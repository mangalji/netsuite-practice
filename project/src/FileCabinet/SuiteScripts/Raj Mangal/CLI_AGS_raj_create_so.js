
/**
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 * @NModuleScope SameAccount
 */

define([
    'N/currentRecord',
    'N/url',
    'N/https',
    'N/ui/dialog'
],function(currentRecord,url,https,dialog){

    var processing = false;

    function pageInit(context){
    }

    function createSalesOrder(){

        if(processing){
            return;
        }

        processing = true;

        try{

            var invoiceId = currentRecord.get().id;

            var suiteletUrl = url.resolveScript({
                scriptId:'customscript4600',
                deploymentId:'customdeploy1',
                returnExternalUrl:false
            });

            https.post.promise({
                url:suiteletUrl,
                body:'invoiceId=' + encodeURIComponent(invoiceId),
                headers:{
                    'Content-Type':'application/x-www-form-urlencoded'
                }
            }).then(function(response){

                var result = JSON.parse(response.body);

                if(!result.success){

                    if(!result.salesOrderId){
                        processing = false;
                    }

                    return dialog.alert({
                        title:'Sales Order Creation Failed',
                        message:result.message
                    });
                }

                window.location.reload();

            }).catch(function(error){

                dialog.alert({
                    title:'Error',
                    message:error.message +
                        '. Check whether a Sales Order was created before retrying.'
                });
            });

        } catch(e){

            processing = false;

            dialog.alert({
                title:'Error',
                message:e.message
            });
        }
    }

    return {
        pageInit:pageInit,
        createSalesOrder:createSalesOrder
    };
});
