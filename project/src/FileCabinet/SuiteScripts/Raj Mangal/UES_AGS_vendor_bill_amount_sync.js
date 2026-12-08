/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * @NModuleScope SameAccount
 */

define(['N/search', 'N/record'], function(search, record){
    function afterSubmit(context){
        if(
            context.type !== context.UserEventType.EDIT &&
            context.type !== context.UserEventType.CREATE
        ){
            return;
        }

        var vendorBillId = context.newRecord.id;

        var vendorBill = record.load({
            type:record.Type.VENDOR_BILL,
            id:vendorBillId
        });

        var subtotal = vendorBill.getValue({
            fieldId:'subtotal'
        })
        var totalAmount = vendorBill.getValue({
            fieldId:'total'
        });

        var invoiceSearch = search.create({
            type:'customrecord1526',
            filters:[
                ['custrecord_linked_po_id','anyof',vendorBillId],
                'AND',
                ['custrecord_record_status','anyof','5']
            ],
            columns:['internalid']
        });
        
        invoiceSearch.run().each(function(result){
            record.submitFields({
                type:'customrecord1526',
                id:result.id,
                values:{
                    custrecordcustrecord_subtotal: subtotal,
                    custrecordcustrecord_total_amount: totalAmount
                }
            });

            log.audit('ocr amount updated',{
                invoiceId: result.id,
                vendorBillId: vendorBillId,
                subtotal: subtotal,
                totalAmount: totalAmount
            });

            return true;
        });
    }

    return {
        afterSubmit:afterSubmit
    };
})