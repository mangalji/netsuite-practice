/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 * @NModuleScope SameAccount
 */
define(
    ['N/record', 'N/search', 'N/redirect', 'N/log'],
    function(record, search, redirect
             , log) {

        function onRequest(context) {

            try {

                var invoiceId =
                    context.request.parameters.invoice_id;

                if (!invoiceId) {
                    context.response.write(
                        'ERROR: No invoice ID provided.'
                    );
                    return;
                }

                log.audit(
                    'Create Vendor Bill',
                    'Starting for invoice record ID: ' + invoiceId
                );

                var invoiceRec = record.load({
                    type: 'customrecord1526',
                    id: invoiceId
                });

                // Check whether Vendor Bill already exists
                var existingBillId = invoiceRec.getValue({
                    fieldId: 'custrecord_linked_vb_id'
                });

                if (existingBillId) {

                    redirect.toRecord({
                        type: record.Type.VENDOR_BILL,
                        id: existingBillId
                    });

                    return;
                }

                var vendorName = invoiceRec.getValue({
                    fieldId: 'custrecordcustrecord_vendor_name'
                }) || '';

                var invoiceNumber = invoiceRec.getValue({
                    fieldId: 'custrecord_invoice_number'
                }) || '';

                var invoiceDate = invoiceRec.getValue({
                    fieldId: 'custrecord_invoice_date'
                });

                var dueDate = invoiceRec.getValue({
                    fieldId: 'custrecordcustrecord_due_date'
                });

                var memo =
                    'Vendor Bill created from Invoice #' +
                    invoiceNumber;

                // Find vendor internal ID
                var vendorId = findVendorId(vendorName);

                log.audit('Invoice Data', {
                    vendorName: vendorName,
                    vendorId: vendorId,
                    invoiceNumber: invoiceNumber,
                    invoiceDate: invoiceDate,
                    dueDate: dueDate
                });

                if (!vendorId) {

                    context.response.write(
                        'ERROR: Vendor not found: ' + vendorName
                    );

                    return;
                }

                // Fetch OCR child items
                var items = getInvoiceItems(invoiceId);

                log.audit(
                    'Items Found',
                    items.length + ' line item(s)'
                );

                if (items.length === 0) {
                    throw new Error(
                        'No line items found on invoice.'
                    );
                }

                // Validate all items before creating Vendor Bill
                for (var i = 0; i < items.length; i++) {

                    if (!items[i].itemId) {

                        throw new Error(
                            'Item not matched at line ' +
                            (i + 1) + ': ' +
                            items[i].description
                        );
                    }

                    if (
                        !Number.isFinite(items[i].quantity) ||
                        items[i].quantity <= 0
                    ) {
                        throw new Error(
                            'Invalid quantity at line ' + (i + 1)
                        );
                    }

                    if (!Number.isFinite(items[i].unitPrice)) {
                        throw new Error(
                            'Invalid rate at line ' + (i + 1)
                        );
                    }
                }

                // Create Vendor Bill
                var bill = record.create({
                    type: record.Type.VENDOR_BILL,
                    isDynamic: false
                });

                bill.setValue({
                    fieldId: 'entity',
                    value: Number(vendorId)
                });

                bill.setValue({
                    fieldId: 'memo',
                    value: memo
                });

                // Vendor Invoice Number
                if (invoiceNumber) {

                    bill.setValue({
                        fieldId: 'tranid',
                        value: String(invoiceNumber)
                    });
                }

                // Invoice Date
                if (invoiceDate) {

                    bill.setValue({
                        fieldId: 'trandate',
                        value: invoiceDate
                    });
                }

                // Due Date
                if (dueDate) {

                    bill.setValue({
                        fieldId: 'duedate',
                        value: dueDate
                    });
                }

                // Add Vendor Bill line items
                for (var j = 0; j < items.length; j++) {
                
                    var itm = items[j];
                
                    bill.setSublistValue({
                        sublistId: 'item',
                        fieldId: 'item',
                        line: j,
                        value: Number(itm.itemId)
                    });
                
                    if (itm.description) {
                    
                        bill.setSublistValue({
                            sublistId: 'item',
                            fieldId: 'description',
                            line: j,
                            value: itm.description
                        });
                    }
                
                    bill.setSublistValue({
                        sublistId: 'item',
                        fieldId: 'quantity',
                        line: j,
                        value: itm.quantity
                    });
                
                    bill.setSublistValue({
                        sublistId: 'item',
                        fieldId: 'rate',
                        line: j,
                        value: itm.unitPrice
                    });
                
                    log.audit('Vendor Bill Line Added', itm);
                }

                // Save Vendor Bill

                  log.audit('Vendor Bill Validation Debug', {
                    customForm: bill.getValue({
                      fieldId: 'customform'
                    }),
                    warehouse: bill.getValue({
                      fieldId: 'location'
                    }),
                    isWarehouseMandatory: bill.getField({
                        fieldId: 'location'
                      }).isMandatory
                    });
                  var billId = bill.save({
                    enableSourcing: true,
                    ignoreMandatoryFields: true
                  });

                log.audit(
                    'Vendor Bill Created',
                    'Vendor Bill ID: ' + billId
                );

                // Link Vendor Bill with OCR record
                try {

                    record.submitFields({
                        type: 'customrecord1526',
                        id: invoiceId,
                        values: {
                            custrecord_linked_vb_id: String(billId)
                        }
                    });

                } catch (linkError) {

                    log.error(
                        'Vendor Bill Linking Error',
                        {
                            billId: billId,
                            invoiceId: invoiceId,
                            error: linkError.message
                        }
                    );

                    context.response.write(
                        'Vendor Bill created successfully. ID: ' +
                        billId +
                        '. OCR record linking failed. Do not retry creation.'
                    );

                    return;
                }

                // Redirect to created Vendor Bill
                redirect.toRecord({
                    type: record.Type.VENDOR_BILL,
                    id: billId
                });

            } catch (e) {

                log.error(
                    'Create Vendor Bill Error',
                    e.message + '\n' + e.stack
                );

                context.response.write(
                    'ERROR NAME: ' + e.name +
                    '\n\nERROR MESSAGE: ' + e.message +
                    '\n\nSTACK TRACE:\n' + e.stack
                );
            }
        }

        // Find vendor using extracted vendor name
        function findVendorId(vendorName) {

            if (!vendorName) return null;

            vendorName = String(vendorName).trim();

            var results = search.create({
                type: search.Type.VENDOR,
                filters: [
                    ['isinactive', 'is', 'F'],
                    'AND',
                    ['entityid', 'is', vendorName]
                ],
                columns: [
                    'internalid'
                ]
            }).run().getRange({
                start: 0,
                end: 2
            });

            if (results.length > 1) {

                throw new Error(
                    'Multiple vendors found for: ' + vendorName
                );
            }

            if (results.length === 1) {

                return results[0].getValue({
                    name: 'internalid'
                });
            }

            return null;
        }

        // Fetch items from existing OCR child record
        function getInvoiceItems(invoiceId) {

            var items = [];

            var itemSearch = search.create({
                type: 'customrecord1527',

                filters: [
                    ['custrecord157', 'anyof', invoiceId]
                ],

                columns: [
                    search.createColumn({
                        name: 'internalid',
                        sort: search.Sort.ASC
                    }),

                    search.createColumn({
                        name: 'custrecord156'
                    }),

                    search.createColumn({
                        name: 'custrecord158'
                    }),

                    search.createColumn({
                        name: 'custrecord159'
                    }),

                    search.createColumn({
                        name: 'custrecord160'
                    }),

                    search.createColumn({
                        name: 'custrecord_custrecord_remark'
                    })
                ]
            });

            var pagedData = itemSearch.runPaged({
                pageSize: 1000
            });

            pagedData.pageRanges.forEach(function(pageRange) {

                var page = pagedData.fetch({
                    index: pageRange.index
                });

                page.data.forEach(function(result) {

                    var itemId = result.getValue({
                        name: 'custrecord156'
                    }) || null;

                    var description = result.getText({
                        name: 'custrecord156'
                    }) || '';

                    var remark = result.getValue({
                        name: 'custrecord_custrecord_remark'
                    }) || '';

                    items.push({

                        itemId: itemId,

                        description: description || remark,

                        quantity: parseFloat(
                            result.getValue({
                                name: 'custrecord158'
                            })
                        ),

                        unitPrice: parseFloat(
                            result.getValue({
                                name: 'custrecord159'
                            })
                        ),

                        total: parseFloat(
                            result.getValue({
                                name: 'custrecord160'
                            })
                        )
                    });
                });
            });

            return items;
        }

        return {
            onRequest: onRequest
        };
    }
);