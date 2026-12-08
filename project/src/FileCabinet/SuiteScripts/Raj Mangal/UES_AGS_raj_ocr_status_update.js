/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * @NModuleScope SameAccount
 */

define(['N/search', 'N/record'], function(search, record) {

    function beforeSubmit(context) {

        log.audit('Before Submit Triggered', {
            eventType: context.type
        });

        // if(context.newRecord && context.newRecord.type === 'customrecord1527' && 
        //     (context.type === context.UserEventType.CREATE ||
        //         context.type === context.UserEventType.EDIT
        //     )
        // ){
        //     var item = context.newRecord;
        //     var itemId = item.getValue({
        //         fieldId:'custrecord156'
        //     });
        //     item.setValue({
        //         fieldId:'custrecord_item_status',
        //         value: itemId? 'Item Found' : "Item not Found"
        //     });

        //     return;
        // }

        if (context.type !== context.UserEventType.EDIT) {
            return;
        }

        var invoice = context.newRecord;

        if (invoice.type !== 'customrecord1526') {
            return;
        }

        var vendorBillId = invoice.getValue({
            fieldId: 'custrecord_linked_po_id'
        });

        if (vendorBillId) {

            invoice.setValue({
                fieldId: 'custrecord_record_status',
                value: 5
            });
        }
    }

    function beforeLoad(context){
        if(context.type !== context.UserEventType.VIEW){
            return;
        }
        var invoice = context.newRecord;

        if(invoice.type !== 'customrecord1526'){
            return;
        }

        var invoiceId = invoice.id;

        if(!invoiceId)return;

      var vendorBillId = invoice.getValue({
            fieldId:'custrecord_linked_po_id'
        });

        if(vendorBillId){
            var vendorBill = record.load({
                type:record.Type.VENDOR_BILL,
                id:vendorBillId
            });

            var billSubtotal = vendorBill.getValue({
                fieldId:'subtotal'
            });
            var billTotalAmount = vendorBill.getValue({
                fieldId:'total'
            });

          var subtotalField = context.form.getField({
                id:'custrecordcustrecord_subtotal'
            });
            var totalAmountField  = context.form.getField({
                id:'custrecordcustrecord_total_amount'
            });

            if(subtotalField){
                subtotalField.defaultView = String(billSubtotal)
            }
            if(totalAmountField){
                totalAmountField.defaultView = String(billTotalAmount)
            }
            
            var currentSubtotal = invoice.getValue({
                fieldId:'custrecordcustrecord_subtotal'
            });
            var currentTotalAmount = invoice.getValue({
                fieldId:'custrecordcustrecord_total_amount'
            });

            if(
                Number(currentSubtotal) !== Number(billSubtotal) ||
                Number(currentTotalAmount) !== Number(billTotalAmount)
            ){
                record.submitFields({
                    type:'customrecord1526',
                    id:invoiceId,
                    values:{
                        custrecordcustrecord_subtotal: billSubtotal,
                        custrecordcustrecord_total_amount: billTotalAmount
                    }
                });
            }
        }

        // var itemSearch = search.create({
        //     type:'customrecord1527',
        //     filters:[
        //         ['custrecord157','anyof',invoiceId]
        //     ],
        //     columns:[
        //         'internalid',
        //         'custrecord156',
        //         'custrecord_item_status'
        //     ]
        // });
        // itemSearch.run().each(function(result){
        //     var childId = result.id;
        //     var itemId = result.getValue({
        //         name:'custrecord156'
        //     })

        //     var currentStatus = result.getValue({
        //         name:'custrecord_item_status'
        //     });

        //     var status = itemId ? 'Item Found' : 'Item not Found';
            
        //     if(currentStatus !== status){
        //         record.submitFields({
        //             type:'customrecord1527',
        //             id:childId,
        //             values:{
        //                 custrecord_item_status:status
        //             }
        //         });
        //     }
        //     return true;
        // });
    }

    function afterSubmit(context) {

        log.audit('After Submit Triggered', {
            eventType: context.type
        });

        if (
            context.type !== context.UserEventType.CREATE &&
            context.type !== context.UserEventType.DELETE &&
            context.type !== context.UserEventType.EDIT
        ) {
            return;
        }

        var currentRecord =
            context.type === context.UserEventType.DELETE
                ? context.oldRecord
                : context.newRecord;

        var invoiceId;

        if (currentRecord.type === 'customrecord1526') {

            if (context.type === context.UserEventType.DELETE) {
                return;
            }

            invoiceId = currentRecord.id;

        } else if (currentRecord.type === 'customrecord1527') {

            invoiceId = currentRecord.getValue({
                fieldId: 'custrecord157'
            });
        }

        if (!invoiceId) return;

        log.audit('Parent Invoice ID', invoiceId);

        var invoice = record.load({
            type: 'customrecord1526',
            id: invoiceId
        });

        var vendorId = invoice.getValue({
            fieldId: 'custrecordcustrecord_vendor_name'
        });

        var vendorBillId = invoice.getValue({
            fieldId: 'custrecord_linked_po_id'
        });

        var currentStatus = invoice.getValue({
            fieldId: 'custrecord_record_status'
        });

        var status = 3;

        if (vendorBillId) {

            status = 5;

        } else {

            var totalItems = search.create({
                type: 'customrecord1527',
                filters: [
                    ['custrecord157', 'anyof', invoiceId]
                ]
            }).runPaged().count;

            var unmatchedItems = search.create({
                type: 'customrecord1527',
                filters: [
                    ['custrecord157', 'anyof', invoiceId],
                    'AND',
                    ['custrecord156', 'anyof', '@NONE@']
                ]
            }).runPaged().count;

            log.audit('Validation Details', {
                invoiceId: invoiceId,
                vendorId: vendorId,
                vendorBillId: vendorBillId,
                totalItems: totalItems,
                unmatchedItems: unmatchedItems
            });

            if ( vendorId && totalItems > 0 && unmatchedItems === 0) {
                status = 2;
            }
        }

        if (Number(currentStatus) === status) {
            return;
        }

        record.submitFields({
            type: 'customrecord1526',
            id: invoiceId,
            values: {
                custrecord_record_status: status
            }
        });

        log.audit('Status Updated', status);
    }

    return {
        beforeSubmit: beforeSubmit,
        beforeLoad: beforeLoad,
        afterSubmit: afterSubmit
    };
});