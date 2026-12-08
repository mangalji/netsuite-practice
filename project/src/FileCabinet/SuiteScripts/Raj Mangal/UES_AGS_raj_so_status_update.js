/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * @NModuleScope SameAccount
 */

define(['N/search','N/record','N/file','N/ui/serverWidget','N/log','N/redirect'],function(search,record,file,serverWidget,log,redirect){
    
    function beforeLoad(context){
        if(context.type !== context.UserEventType.VIEW){
            return;
        }
        var invoice = context.newRecord;

        if(invoice.type !== 'customrecord_zsor_mail'){
            return;
        }

        var invoiceId = invoice.id;

        if(!invoiceId)return;

        var fileId = invoice.getValue({
            fieldId:'custrecord272'
        });
        var mailBody = invoice.getValue({
            fieldId:'custrecord263'
        }) || '';

        var previewContent = '';
        var viewerTitle = 'Email Viewer';

        try{
            if(fileId){
                var uploadedFile = file.load({
                    id:fileId
                });

                if(uploadedFile.fileType === file.Type.PDF){
                    viewerTitle = 'PDF Viewer';

                    previewContent =  
                        '<embed src="' +
                        escapeHtml(uploadedFile.url) +
                        '#toolbar=0&navpanes=0&scrollbar=1" ' +
                        'type="application/pdf" ' +
                        'style="width:100%;height:100%;">';
                } else if(
                    uploadedFile.fileType === file.Type.PLAINTEXT
                ){
                    viewerTitle = 'Text File Viewer';

                    previewContent =
                        '<pre class="so-text-preview">' +
                        escapeHtml(uploadedFile.getContents()) +
                        '</pre>';
                }
            }
        } catch(e){
            log.error('file preview error', e.message);
        }

        if(!previewContent){
            previewContent =
                '<pre class="so-text-preview">' +
                escapeHtml(mailBody || 'No preview available') +
                '</pre>';
        }
        var serializedPreviewContent = JSON.stringify(previewContent)
            .replace(/</g, '\\u003c');

        var serializedViewerTitle = JSON.stringify(viewerTitle);

        var viewer = context.form.addField({
            id:'custpage_so_file_viewer',
            type:serverWidget.FieldType.INLINEHTML,
            label:'File Viewer'
        });

        viewer.defaultValue=`
         <style>
                    #div__body {
                        position: relative !important;
                        width: 100% !important;
                        max-width: 100% !important;
                        height: calc(100vh - 110px) !important;
                        min-height: 420px !important;
                        overflow: hidden !important;
                    }
                    #pdfSplitRoot {
                        display: grid;
                        grid-template-columns: minmax(0, 1fr) 8px minmax(0, 1fr);
                        width: 100%;
                        height: 100%;
                        min-width: 0;
                        min-height: 0;
                        overflow: hidden;
                        background: #fff;
                    }
                    #pdfSplitPane {
                        min-width: 0;
                        min-height: 0;
                        display: flex;
                        flex-direction: column;
                        overflow: hidden;
                        background: #525659;
                    }
                    #pdfSplitHeader {
                        flex: 0 0 auto;
                        padding: 13px 18px;
                        color: #fff;
                        background: #1e1e1e;
                        border-bottom: 2px solid #3d3d3d;
                        font: 600 14px Arial, sans-serif;
                    }
                    #pdfSplitContent {
                        flex: 1 1 auto;
                        min-height: 0;
                        overflow: auto;
                        background: #525659;
                    }
                    #pdfSplitContent embed {
                        display: block;
                        width: 100%;
                        height: 100%;
                        min-height: 360px;
                        border: 0;
                        background: #fff;
                    }
                    .so-text-preview {
                        min-height: 100%;
                        white-space: pre-wrap;
                        overflow-wrap: anywhere;
                        padding: 18px;
                        font-family: Arial, sans-serif;
                        font-size: 14px;
                        line-height: 1.6;
                        margin: 0;
                        color: #222;
                        background: #fff;
                        box-sizing: border-box;
                    }
                    #pdfSplitDivider {
                        flex: 0 0 8px;
                        position: relative;
                        cursor: col-resize;
                        background: #d1d5db;
                        touch-action: none;
                        user-select: none;
                    }
                    #pdfSplitDivider:hover,
                    #pdfSplitDivider:focus {
                        background: #4b82c3;
                        outline: none;
                    }
                    #pdfSplitDivider::after {
                        content: '';
                        position: absolute;
                        top: 50%;
                        left: 2px;
                        width: 4px;
                        height: 44px;
                        transform: translateY(-50%);
                        border-radius: 3px;
                        background: rgba(0, 0, 0, .28);
                    }
                    #pdfSplitForm {
                        min-width: 0;
                        min-height: 0;
                        width: 100%;
                        height: 100%;
                        overflow: auto;
                        box-sizing: border-box;
                        background: #fff;
                    }
                    #pdfSplitForm > .uir-page-wrapper {
                        width: 100% !important;
                        max-width: 100% !important;
                        margin: 0 !important;
                        padding: 15px !important;
                        box-sizing: border-box;
                    }
                    
                    #pdfSplitForm * {
                        max-width: 100% !important;
                        box-sizing: border-box;
                    }
                    #pdfSplitForm table {
                        max-width: 100% !important;
                    }
                    /* Keep NetSuite's action toolbar at its natural width. A
                       blanket 100% table width stretches its button cells and
                       causes the buttons to spread or shift at the split edge. */
                    #pdfSplitForm .uir-record-header-buttons,
                    #pdfSplitForm .uir-button-row,
                    #pdfSplitForm .uir-record-header-buttons table,
                    #pdfSplitForm .uir-button-row table {
                        width: auto !important;
                        max-width: 100% !important;
                    }
                    #pdfSplitForm .uir-record-header-buttons,
                    #pdfSplitForm .uir-button-row {
                        box-sizing: border-box !important;
                        margin-left: 0 !important;
                        padding-left: 0 !important;
                    }
                    #pdfSplitForm th,
                    #pdfSplitForm td,
                    #pdfSplitForm label {
                        white-space: normal !important;
                        overflow-wrap: anywhere;
                    }
                    
                    #pdfSplitForm iframe {
                        max-width: 100%;
                    }
                    @media (max-width: 640px) {
                        #div__body {
                            height: calc(100vh - 90px) !important;
                            min-height: 360px !important;
                        }
                    }
                </style>

                <script>
                    (function () {
                        var previewContent = ${serializedPreviewContent};
                        var viewerTitle = ${serializedViewerTitle};

                        function setupSplitView() {
                            var bodyDiv = document.getElementById('div__body');
                            if (!bodyDiv || document.getElementById('pdfSplitRoot')) return;

                            var root = document.createElement('div');
                            root.id = 'pdfSplitRoot';
                            root.style.gridTemplateColumns = 'minmax(0, 1fr) 8px minmax(0, 1fr)';

                            var pdfPane = document.createElement('section');
                            pdfPane.id = 'pdfSplitPane';
                            var header = document.createElement('div');
                            header.id = 'pdfSplitHeader';
                            header.textContent = viewerTitle;
                            var content = document.createElement('div');
                            content.id = 'pdfSplitContent';

                            content.innerHTML = previewContent;
                            pdfPane.appendChild(header);
                            pdfPane.appendChild(content);

                            var divider = document.createElement('div');
                            divider.id = 'pdfSplitDivider';
                            divider.setAttribute('role', 'separator');
                            divider.setAttribute('aria-label', 'Resize PDF and record panels');
                            divider.setAttribute('aria-orientation', 'vertical');
                            divider.setAttribute('aria-valuemin', '20');
                            divider.setAttribute('aria-valuemax', '80');
                            divider.setAttribute('aria-valuenow', '50');
                            divider.tabIndex = 0;

                            var formPane = document.createElement('div');
                            formPane.id = 'pdfSplitForm';
                            while (bodyDiv.firstChild) formPane.appendChild(bodyDiv.firstChild);

                            root.appendChild(pdfPane);
                            root.appendChild(divider);
                            root.appendChild(formPane);
                            bodyDiv.appendChild(root);

                            function setPdfWidth(clientX) {
                                var bounds = root.getBoundingClientRect();
                                var availableWidth = bounds.width - divider.offsetWidth;
                                var percent = ((clientX - bounds.left) / availableWidth) * 100;
                                percent = Math.max(20, Math.min(80, percent));
                                root.style.gridTemplateColumns = percent + '% 8px minmax(0, 1fr)';
                                divider.setAttribute('aria-valuenow', String(Math.round(percent)));
                            }

                            divider.addEventListener('pointerdown', function (event) {
                                event.preventDefault();
                                divider.setPointerCapture(event.pointerId);
                                setPdfWidth(event.clientX);
                            });
                            divider.addEventListener('pointermove', function (event) {
                                if (divider.hasPointerCapture(event.pointerId)) setPdfWidth(event.clientX);
                            });
                            divider.addEventListener('keydown', function (event) {
                                var bounds = root.getBoundingClientRect();
                                var current = pdfPane.getBoundingClientRect().width;
                                var next;
                                if (event.key === 'ArrowLeft') next = current - 24;
                                else if (event.key === 'ArrowRight') next = current + 24;
                                else return;
                                event.preventDefault();
                                setPdfWidth(bounds.left + next);
                            });
                        }

                        if (document.readyState === 'loading') {
                            document.addEventListener('DOMContentLoaded', setupSplitView);
                        } else {
                            setupSplitView();
                        }
                    })();
                </script>
        `;

        var customerId = invoice.getValue({
            fieldId:'custrecord264'
        });
        var salesOrderId = invoice.getValue({
            fieldId:'custrecord276'
        });
        var currentSOStatus = invoice.getValue({
            fieldId:'custrecord277'
        });
        var currentSOTotal = invoice.getValue({
            fieldId:'custrecord275'
        });
        var totalItems = 0;
        var invalidItems = 0;
        var soTotal = 0;
        var itemSearch = search.create({
            type:'customrecord_zsor_line',
            filters:[
                ['custrecord278','anyof',invoiceId]
            ],
            columns:[
                'internalid','custrecord279','custrecord282','custrecord283','custrecord_ags_so_item_status','custrecord_ags_so_total_price'
            ]
        });

        itemSearch.run().each(function(result){

            totalItems++;

            var itemId = result.getValue({
                name:'custrecord279'
            });

            var quantity = result.getValue({
                name:'custrecord282'
            })

            var rate = result.getValue({
                name:'custrecord283'
            });

            var currentStatus = result.getValue({
                name:'custrecord_ags_so_item_status'
            });

            var currentTotal = result.getValue({
                name:'custrecord_ags_so_total_price'
            });

            var status = itemId ? 'Item Found' : 'Item Not Found';
            
            var totalPrice = currentTotal == null || currentTotal === '' 
                ? '' : Number(currentTotal);
            if(
                quantity !== '' &&
                quantity !== null &&
                rate !== '' &&
                rate !== null &&
                Number.isFinite(Number(quantity)) &&
                Number.isFinite(Number(rate))
            ){
                totalPrice = Number(
                    (Number(quantity) * Number(rate)).toFixed(2)
                );
            }

            if(
                !itemId
            ){
                invalidItems++;
            }

            if(totalPrice !== '' && Number.isFinite(Number(totalPrice))){
                soTotal += Number(totalPrice);
            }

            var sameTotal = 
                totalPrice === '' 
                    ? (currentTotal === '' || currentTotal == null) 
                    :(currentTotal !== '' &&
                        currentTotal != null &&
                        Number(currentTotal) === totalPrice);
            
            if(
                currentStatus !== status ||
                !sameTotal
            )
            {
               record.submitFields({
                   type:'customrecord_zsor_line',
                   id:result.id,
                   values:{
                       custrecord_ags_so_item_status:status,
                       custrecord_ags_so_total_price:totalPrice
                   }
               });
            }
            return true;
        });

        if(!salesOrderId){
            var soStatus = 3;
            if(
                customerId &&
                totalItems > 0 &&
                invalidItems === 0
            ){
                soStatus = 2;
            }

            soTotal = Number(soTotal.toFixed(2));

            if(
                Number(currentSOStatus) !== soStatus ||
                currentSOTotal === '' ||
                currentSOTotal == null ||
                Number(currentSOTotal) !== soTotal
            ){
                record.submitFields({
                    type:'customrecord_zsor_mail',
                    id:invoiceId,
                    values:{
                        custrecord277:soStatus,
                        custrecord275:soTotal
                    }
                });

                redirect.toRecord({
                    type:'customrecord_zsor_mail',
                    id:invoiceId
                });

                return;
            }
        }

        context.form.removeButton({
            id:'print'
        });
        if(
            Number(currentSOStatus) === 2 &&
            !salesOrderId
        ){

            context.form.clientScriptModulePath =
                './CLI_AGS_raj_create_so.js';

            context.form.addButton({
                id:'custpage_create_sales_order',
                label:'Create Sales Order',
                functionName:'createSalesOrder'
            });
        }
    }

    function beforeSubmit(context){
        if(
            context.type !== context.UserEventType.CREATE && 
            context.type !== context.UserEventType.EDIT
        ){
            return;
        }

        var currentRecord = context.newRecord;

        if(currentRecord.type === 'customrecord_zsor_line'){
            var itemId = currentRecord.getValue({
                fieldId:'custrecord279'
            });

            var quantity = currentRecord.getValue({
                fieldId: 'custrecord282'
            });

            var rate = currentRecord.getValue({
                fieldId: 'custrecord283'
            });

            currentRecord.setValue({
                fieldId:'custrecord_ags_so_item_status',
                value: itemId ? 'Item Found' : 'Item Not Found'
            });

            if(
                quantity !== '' &&
                quantity != null &&
                rate !== '' &&
                rate != null &&
                Number.isFinite(Number(quantity)) &&
                Number.isFinite(Number(rate))
            ){
                var totalPrice = Number(
                    (Number(quantity) * Number(rate)).toFixed(2)
                );
            }

            currentRecord.setValue({
                fieldId:'custrecord_ags_so_total_price',
                value: totalPrice
            });

            // if (
            //     quantity !== '' &&
            //     quantity != null &&
            //     rate !== '' &&
            //     rate != null &&
            //     Number.isFinite(Number(quantity)) &&
            //     Number.isFinite(Number(rate))
            // ){
            //     totalPrice = Number(
            //     (Number(quantity) * Number(rate).toFixed(2))
            //     );
            // }

            // currentRecord.setValue({
            //     fieldId:'custrecord_ags_so_total_price',
            //     value:totalPrice
            // });
            return;
        }

        // if(currentRecord.type !== 'customrecord_zsor_mail'){
        //     var salesOrderId = currentRecord.getValue({
        //         fieldId:'custrecord276'
        //     });

        //     if(salesOrderId){

        //         currentRecord.setValue({
        //             fieldId:'custrecord277',
        //             value:5
        //         });
        //     }
        // }   
    }

    function afterSubmit(context){
        if(
            context.type !== context.UserEventType.EDIT &&
            context.type !== context.UserEventType.CREATE &&
            context.type !== context.UserEventType.DELETE
        ){
            return;
        }

        var currentRecord = 
            context.type === context.UserEventType.DELETE ? context.oldRecord : context.newRecord;

        var invoiceId;

        if(currentRecord.type === 'customrecord_zsor_mail'){
            if(context.type === context.UserEventType.DELETE){
                return;
            }

            invoiceId = currentRecord.id;
        } else if(
            currentRecord.type === 'customrecord_zsor_line'
        ){
            invoiceId = currentRecord.getValue({
                fieldId:'custrecord278'
            });
        }

        if(!invoiceId)return;

        var invoice = record.load({
            type:'customrecord_zsor_mail',
            id:invoiceId
        });

        var customerId = invoice.getValue({
            fieldId:'custrecord264'
        });

        var salesOrderId = invoice.getValue({
            fieldId: 'custrecord276'
        });

        var currentStatus = invoice.getValue({
            fieldId:'custrecord277'
        });

        var status = 3
        var errors = [];
        var total = 0

        if(salesOrderId){
            
            var salesOrder = record.load({
                type:record.Type.SALES_ORDER,
                id:salesOrderId
            });
            
            total = salesOrder.getValue({
                fieldId:'total'
            });
            status = 5;
        } else {
            if(!customerId){
                errors.push('Customer is missing')
            }
            var totalItems = 0;
            
            var itemSearch = search.create({
                type:'customrecord_zsor_line',
                filters:[
                    ['custrecord278','anyof',invoiceId]
                ],
                columns:[
                    'internalid',
                    'custrecord279',
                    'custrecord280',
                    'custrecord282',
                    'custrecord283',
                    'custrecord_ags_so_total_price'
                ]
            });

            itemSearch.run().each(function(result){
                totalItems++;
                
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

                if(!itemId){
                    errors.push(itemName + ': Item not found');
                }

                var totalPrice = result.getValue({
                    name:'custrecord_ags_so_total_price'
                });

                if(
                    quantity !== '' &&
                    quantity != null &&
                    rate !== '' &&
                    rate != null &&
                    Number.isFinite(Number(quantity)) &&
                    Number.isFinite(Number(rate))
                ){
                    total += Number(
                        (Number(quantity) * Number(rate)).toFixed(2)
                    );
                } else if(
                    totalPrice !== '' &&
                    totalPrice != null &&
                    Number.isFinite(Number(totalPrice))
                ){
                    total += Number(totalPrice);
                }

                return true;
            });

            if(totalItems === 0){
                errors.push('No items found');
            }

            if(errors.length === 0){
                status = 2;
            }
            total = Number(total.toFixed(2));
        }

        var currentTotal = invoice.getValue({
            fieldId:'custrecord275'
        });

        log.audit('Sales Order Validation', {
            invoiceId: invoiceId,
            customerId: customerId,
            salesOrderId: salesOrderId,
            status: status,
            total: total,
            errors: errors
        });

        if(
            Number(currentStatus) === status &&
            currentTotal !== '' &&
            currentTotal != null &&
            Number(currentTotal) === Number(total)
        ){
            return;
        }

        record.submitFields({
            type:'customrecord_zsor_mail',
            id:invoiceId,
            values:{
                custrecord277: status,
                custrecord275: total
            }
        });

        log.audit('sales order record updated',{
            invoiceId:invoiceId,
            status:status,
            total:total,
            errors:errors
        });
    }
    function escapeHtml(value) {

        return String(value || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    return {
        beforeLoad:beforeLoad,
        beforeSubmit:beforeSubmit,
        afterSubmit:afterSubmit
    };
});