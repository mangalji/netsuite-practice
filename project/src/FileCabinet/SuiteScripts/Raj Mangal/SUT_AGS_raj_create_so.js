/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 * @NModuleScope SameAccount
 */

define(['N/record','N/search','N/log'],function(record,search,log){
    function onRequest(context){
        
        var salesOrderId;

        try{
            if(context.request.method !== 'POST'){
                throw new Error('Invalid request type')
            }

            var invoiceId = context.request.parameters.invoiceId;

            if(!invoiceId){
                throw new Error('SO record ID is missing');
            }

            var invoice = record.load({
                type:'customrecord_zsor_mail',
                id:invoiceId
            });

            var linkedSO = invoice.getValue({
                fieldId:'custrecord276'
            });

            if(linkedSO){
                context.response.write(JSON.stringify({
                    success:true,
                    salesOrderId:linkedSO
                }));
                return;
            }

            var status = invoice.getValue({
                fieldId:'custrecord277'
            });

            if(Number(status) !== 2){
                throw new Error('SO record is not ready for processing');
            }

            var customerId = invoice.getValue({
                fieldId:'custrecord264'
            });

            if(!customerId){
                throw new Error('Customer is missing')
            }

            var poNumber = invoice.getValue({
                fieldId:'custrecord266'
            });

            var poDate = invoice.getValue({
                fieldId:'custrecord267'
            });

             var deliveryDate = invoice.getValue({
                fieldId:'custrecord268'
            });

            var locationId = invoice.getValue({
                fieldId:'custrecord269'
            });var memo = invoice.getValue({
                fieldId:'custrecord270'
            });

            var salesOrder = record.create({
                type:record.Type.SALES_ORDER,
                isDynamic:false
            });

            salesOrder.setValue({
                fieldId:'entity',
                value:Number(customerId)
            });

            if(poNumber){
                salesOrder.setValue({
                    fieldId:'otherrefnum',
                    value:poNumber
                });
            }

            if(poDate){
                salesOrder.setValue({
                    fieldId:'trandate',
                    value:poDate
                });
            }

            if(deliveryDate){
                salesOrder.setValue({
                    fieldId:'shipdate',
                    value:deliveryDate
                });
            }

            if(locationId){

                log.audit('Header Location Mapping',{
                    customerId:customerId,
                    subsidiary:salesOrder.getValue({
                        fieldId:'subsidiary'
                    }),
                    locationId:locationId
                });
                salesOrder.setValue({
                    fieldId:'location',
                    value:Number(locationId)
                });
            }

            if(memo){
                salesOrder.setValue({
                    fieldId:'memo',
                    value:memo
                });
            }

            var lineNumber = 0;

            var itemSearch = search.create({
                type:'customrecord_zsor_line',
                filters:[
                    ['custrecord278','anyof',invoiceId]
                ],
                columns:[
                    search.createColumn({
                        name:'internalid',
                        sort:search.Sort.ASC
                    }),
                    'custrecord279',
                    'custrecord280',
                    'custrecord282',
                    'custrecord283',
                    'custrecord_ags_so_total_price'
                    // 'custrecord285'
                ]
            });
            itemSearch.run().each(function(result){
                var itemId = result.getValue({
                    name:'custrecord279'
                });
                var itemName = result.getValue({
                    name:'custrecord280'
                });
                var quantity = result.getValue({
                    name:'custrecord282'
                });
                var rate = result.getValue({
                    name:'custrecord283'
                });

                // var description = result.getValue({
                //     name:'custrecord285'
                // });

                if(!itemId){
                    throw new Error(itemName + ': Item not found');
                }

                var totalPrice = result.getValue({
                    name:'custrecord_ags_so_total_price'
                });

                salesOrder.setSublistValue({
                    sublistId:'item',
                    fieldId:'item',
                    line:lineNumber,
                    value:Number(itemId)
                });

                // salesOrder.setSublistValue({
                //     sublistId:'item',
                //     fieldId:'quantity',
                //     line:lineNumber,
                //     value:Number(quantity)
                // });

                // salesOrder.setSublistValue({
                //     sublistId:'item',
                //     fieldId:'price',
                //     line:lineNumber,
                //     value:-1
                // });

                // salesOrder.setSublistValue({
                //     sublistId:'item',
                //     fieldId:'rate',
                //     line:lineNumber,
                //     value:Number(rate)
                // });

                if(
                    quantity !== '' &&
                    quantity != null &&
                    Number.isFinite(Number(quantity))
                ){
                    salesOrder.setSublistValue({
                        sublistId:'item',
                        fieldId:'quantity',
                        line:lineNumber,
                        value:Number(quantity)
                    });
                }
                
                if(
                    rate !== '' &&
                    rate != null &&
                    Number.isFinite(Number(rate))
                ){
                    salesOrder.setSublistValue({
                        sublistId:'item',
                        fieldId:'price',
                        line:lineNumber,
                        value:-1
                    });
                
                    salesOrder.setSublistValue({
                        sublistId:'item',
                        fieldId:'rate',
                        line:lineNumber,
                        value:Number(rate)
                    });
                }
                
                if(
                    (quantity === '' ||
                     quantity == null ||
                     rate === '' ||
                     rate == null) &&
                    totalPrice !== '' &&
                    totalPrice != null &&
                    Number.isFinite(Number(totalPrice))
                ){
                    salesOrder.setSublistValue({
                        sublistId:'item',
                        fieldId:'amount',
                        line:lineNumber,
                        value:Number(totalPrice)
                    });
                }

                // if(description){
                //     salesOrder.setSublistValue({
                //         sublistId:'item',
                //         fieldId:'description',
                //         line:lineNumber,
                //         value:description
                //     });
                // }

                if(locationId){

                    log.audit('Item Location Mapping',{
                        itemId:itemId,
                        lineNumber:lineNumber,
                        locationId:locationId
                    });
                    salesOrder.setSublistValue({
                        sublistId:'item',
                        fieldId:'location',
                        line:lineNumber,
                        value:Number(locationId)
                    });
                }

                lineNumber++;

                return true;
            });

            if(lineNumber===0){
                throw new Error('no items found')
            }

            salesOrderId = salesOrder.save({
                enableSourcing:true,
                ignoreMandatoryFields:false
            });

            log.audit('sales order created',{
                invoiceId:invoiceId,
                salesOrderId:salesOrderId
            });

            var createdSO = record.load({
                type:record.Type.SALES_ORDER,
                id:salesOrderId
            });

            var total = createdSO.getValue({
                fieldId:'total'
            });

            record.submitFields({
                type:'customrecord_zsor_mail',
                id:invoiceId,
                values:{
                    custrecord276:salesOrderId,
                    custrecord275:total,
                    custrecord277:5
                }
            });

            log.audit('so record updated',{
                invoiceId:invoiceId,
                salesOrderId:salesOrderId,
                total:total,
                status:5
            });

            context.response.write(JSON.stringify({
                success:true,
                salesOrderId:salesOrderId
            }));
        } catch(e){
            log.error('error in sales order creation',{
                message:e.message,
                salesOrderId:salesOrderId,
                stack:e.stack
            });

            context.response.write(JSON.stringify({
                success:false,
                salesOrderId:salesOrderId || null,
                message:salesOrderId ? 'sales order ' + salesOrderId + ' was created but linking failed' : e.message
            }))
        }
    }

    return {
        onRequest:onRequest
    }
})