/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * @NModuleScope SameAccount
 */

define([
    'N/search',
    'N/record',
    'N/log'
], function(search, record, log) {

    function afterSubmit(context) {

        if (context.type !== context.UserEventType.EDIT) {
            return;
        }

        var salesOrderId = context.newRecord.id;

        var salesOrder = record.load({
            type: record.Type.SALES_ORDER,
            id: salesOrderId
        });

        var totalAmount = salesOrder.getValue({
            fieldId: 'total'
        });

        var invoiceSearch = search.create({
            type: 'customrecord_zsor_mail',
            filters: [
                ['custrecord276', 'anyof', salesOrderId],
                'AND',
                ['custrecord277', 'anyof', '5']
            ],
            columns: [
                'internalid',
                'custrecord275'
            ]
        });

        invoiceSearch.run().each(function(result) {

            var currentTotal = result.getValue({
                name: 'custrecord275'
            });

            if (
                currentTotal !== '' &&
                currentTotal !== null &&
                Number(currentTotal) === Number(totalAmount)
            ) {
                return true;
            }

            record.submitFields({
                type: 'customrecord_zsor_mail',
                id: result.id,
                values: {
                    custrecord275: totalAmount
                }
            });

            log.audit('Sales Order Amount Updated', {
                invoiceId: result.id,
                salesOrderId: salesOrderId,
                totalAmount: totalAmount
            });

            return true;
        });
    }

    return {
        afterSubmit: afterSubmit
    };

});