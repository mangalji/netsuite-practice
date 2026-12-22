/**
 *@NApiVersion 2.1
 *@NScriptType Suitelet
 *@NModuleScope SameAccount
 **/

/*************************************************************
 * File Header
 * Script Type: Suitelet
 * Script Name: AGTAX ITC Adjustment
 * File Name  : SUT_AGTAX_ITC_Adjustment.js
 ************************************************************/

define(['N/record', 'N/ui/serverWidget', 'N/url', 'N/search', 'N/runtime', './AGTAX_Library.js', 'N/redirect', 'N/ui/message'], function (record, serverWidget, url, search, runtime, AGTAXLib, redirect, message) {

	function onRequest(context) {
		try {
			if (context.request.method == "GET") {
				_handleGet(context);
			} else {
				_handlePost(context);
			}
		}
		catch (exp) {
			log.error({ title: "onRequest Exception", details: exp });
			var errorMessage = exp.message || exp.name || 'Unknown error';
			context.response.write('<div style="padding:20px;color:#a94442;background:#f2dede;border:1px solid #ebccd1;">' +
				'An error occurred in ITC Adjustment: ' + errorMessage + '</div>');
		}
	}

	function _handleGet(context) {
		var reqObj = context.request;
		var keyword = reqObj.parameters.keyword;
		var Subs = reqObj.parameters.subs;
		var gstinObj = reqObj.parameters.gstinnum;
		var vendorObj = reqObj.parameters.custId;
		var locationObj = reqObj.parameters.locationId;
		var actionObj = reqObj.parameters.custpage_action;
		var resultText = reqObj.parameters.custpage_result;
		var resultIsError = reqObj.parameters.custpage_result_error;

		if (keyword == 'GET_GSTINS') {
			try {
				var gstinSubId = reqObj.parameters.subId;
				var gstinOptions = _getSubsidiaryGstins(gstinSubId);
				var gstinOutput = JSON.stringify(gstinOptions);
				context.response.write({ output: gstinOutput });
			} catch (e) {
				log.error({ title: "GET_GSTINS Exception", details: e });
				context.response.write({ output: JSON.stringify([]) });
			}
			return;
		}

		if (keyword == 'GET_VENDORS') {
			try {
				var vendorSubId = reqObj.parameters.subId;
				var vendorOptions = _getSubsidiaryVendors(vendorSubId);
				var vendorOutput = JSON.stringify(vendorOptions);
				context.response.write({ output: vendorOutput });
			} catch (e) {
				log.error({ title: "GET_VENDORS Exception", details: e });
				context.response.write({ output: JSON.stringify([]) });
			}
			return;
		}

		if (keyword == 'GET_LOCATIONS') {
			try {
				var locationGstinId = reqObj.parameters.gstinId;
				var locationOptions = _getGstinLocations(locationGstinId);
				var locationOutput = JSON.stringify(locationOptions);
				context.response.write({ output: locationOutput });
			} catch (e) {
				log.error({ title: "GET_LOCATIONS Exception", details: e });
				context.response.write({ output: JSON.stringify([]) });
			}
			return;
		}

		var form = serverWidget.createForm({ title: "ITC Adjustment" });
		var scriptObj = runtime.getCurrentScript();
		form.clientScriptModulePath = './CLI_AGTAX_ITC_Adjustment.js';

		if (_dataValidation(resultText)) {
			var messageType = _dataValidation(resultIsError) ? message.Type.ERROR : message.Type.CONFIRMATION;
			form.addPageInitMessage({ type: messageType, title: "ITC Adjustment", message: resultText, duration: 5000 });
		}

		var subsid_arr = [];
		var subs = form.addField({ id: 'custpage_subsidairys', label: 'Subsidiary', type: serverWidget.FieldType.SELECT });
		subs.isMandatory = true;
		try {
			var subsList = AGTAXLib.getReportsSubsidiaryList() || [];
			for (var sb = 0; sb < subsList.length; sb++) {
				var subsValue = subsList[sb].value;
				var subsText = subsList[sb].text;
				subsid_arr.push(subsValue);
				subs.addSelectOption({ value: subsValue, text: subsText });
			}
		} catch (e) {
			// Leave the dropdown empty and still load the rest of the form
			log.error({ title: 'Subsidiary list load failed', details: e.message });
		}
		if (_dataValidation(Subs)) {
			subs.defaultValue = Subs;
		} else if (subsid_arr.length === 1) {
			subs.defaultValue = subsid_arr[0];
			Subs = subsid_arr[0];
		}

		// GSTIN options are loaded for this subsidiary, Location options for the GSTIN
		var activeSubs = Subs || subsid_arr[0];

		var gstinList = _getSubsidiaryGstins(activeSubs);

		var gstin = form.addField({ id: 'custpage_gstin', label: 'GSTIN', type: serverWidget.FieldType.SELECT });
		gstin.isMandatory = true;
		gstin.addSelectOption({ value: '', text: '' });
		for (var gs = 0; gs < gstinList.length; gs++) {
			var gstinValue = gstinList[gs].value;
			var gstinText = gstinList[gs].text;
			gstin.addSelectOption({ value: gstinValue, text: gstinText });
		}
		var activeGstin = '';
		if (_dataValidation(gstinObj)) {
			activeGstin = gstinObj;
		} else if (gstinList.length > 0) {
			activeGstin = gstinList[0].value;
		}
		if (_dataValidation(activeGstin)) { gstin.defaultValue = activeGstin; }

		var vendorList = _getSubsidiaryVendors(activeSubs);

		var vendor = form.addField({ id: 'custpage_vendor', label: 'Vendor', type: serverWidget.FieldType.SELECT });
		vendor.addSelectOption({ value: '', text: '' });
		for (var vn = 0; vn < vendorList.length; vn++) {
			var vendorValue = vendorList[vn].value;
			var vendorText = vendorList[vn].text;
			vendor.addSelectOption({ value: vendorValue, text: vendorText });
		}
		if (_dataValidation(vendorObj)) { vendor.defaultValue = vendorObj; }

		var locationList = _getGstinLocations(activeGstin);

		var location = form.addField({ id: 'custpage_location', label: 'Location', type: serverWidget.FieldType.MULTISELECT });
		for (var lc = 0; lc < locationList.length; lc++) {
			var locationValue = locationList[lc].value;
			var locationText = locationList[lc].text;
			location.addSelectOption({ value: locationValue, text: locationText });
		}
		var locationIds = [];
		if (_dataValidation(locationObj)) {
			locationIds = locationObj.split(',');
			location.defaultValue = locationIds;
		}
		location.updateBreakType({ breakType: serverWidget.FieldBreakType.STARTCOL });

		form.addButton({ id: 'custpage_search', label: "Search", functionName: "fieldData()" });
		// Button band hai: purana post code paid bills par dobara ITC Adjustment bana deta
		// form.addSubmitButton({ id: 'custpage_post', label: "Reverse ITC" });

		var suiteletURL = url.resolveScript({ scriptId: scriptObj.id, deploymentId: scriptObj.deploymentId });
		var suiteletUrlField = form.addField({ id: 'custpage_suitelet_url', type: serverWidget.FieldType.TEXT, label: 'Suitelet URL' });
		suiteletUrlField.defaultValue = suiteletURL;
		suiteletUrlField.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });

		var sublist = form.addSublist({ id: 'custpage_itc_list', type: serverWidget.SublistType.LIST, label: 'Results' });
		sublist.addField({ id: 'custpage_select', type: serverWidget.FieldType.CHECKBOX, label: 'Select' });

		var gstinCol = sublist.addField({ id: 'custpage_s_gstin', type: serverWidget.FieldType.TEXT, label: 'GSTIN' });
		gstinCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
		var receiverCol = sublist.addField({ id: 'custpage_s_receiver', type: serverWidget.FieldType.TEXT, label: 'Receiver Name' });
		receiverCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
		var invTypeCol = sublist.addField({ id: 'custpage_s_invtype', type: serverWidget.FieldType.TEXT, label: 'Invoice Type' });
		invTypeCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
		var docNoCol = sublist.addField({ id: 'custpage_s_docno', type: serverWidget.FieldType.TEXT, label: 'Document Number' });
		docNoCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
		var dateCol = sublist.addField({ id: 'custpage_s_date', type: serverWidget.FieldType.TEXT, label: 'Date' });
		dateCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
		var txnTotalCol = sublist.addField({ id: 'custpage_s_txntotal', type: serverWidget.FieldType.CURRENCY, label: 'Txn Total' });
		txnTotalCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
		var rateCol = sublist.addField({ id: 'custpage_s_rate', type: serverWidget.FieldType.TEXT, label: 'Rate' });
		rateCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
		var lineAmtCol = sublist.addField({ id: 'custpage_s_lineamt', type: serverWidget.FieldType.CURRENCY, label: 'Line Amount' });
		lineAmtCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
		var igstCol = sublist.addField({ id: 'custpage_s_igst', type: serverWidget.FieldType.CURRENCY, label: 'IGST Amt' });
		igstCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
		var cgstCol = sublist.addField({ id: 'custpage_s_cgst', type: serverWidget.FieldType.CURRENCY, label: 'CGST Amt' });
		cgstCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
		var sgstCol = sublist.addField({ id: 'custpage_s_sgst', type: serverWidget.FieldType.CURRENCY, label: 'SGST Amt' });
		sgstCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
		var posCol = sublist.addField({ id: 'custpage_s_pos', type: serverWidget.FieldType.TEXT, label: 'Place of Supply' });
		posCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });

		var billIdCol = sublist.addField({ id: 'custpage_s_billid', type: serverWidget.FieldType.TEXT, label: 'Bill ID' });
		billIdCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		var lineKeyCol = sublist.addField({ id: 'custpage_s_linekey', type: serverWidget.FieldType.TEXT, label: 'Line Key' });
		lineKeyCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		var vendorIdCol = sublist.addField({ id: 'custpage_s_vendorid', type: serverWidget.FieldType.TEXT, label: 'Vendor ID' });
		vendorIdCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		var locationIdCol = sublist.addField({ id: 'custpage_s_locationid', type: serverWidget.FieldType.TEXT, label: 'Location ID' });
		locationIdCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		var accountIdCol = sublist.addField({ id: 'custpage_s_accountid', type: serverWidget.FieldType.TEXT, label: 'Account ID' });
		accountIdCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		var gstTypeCol = sublist.addField({ id: 'custpage_s_gsttype', type: serverWidget.FieldType.TEXT, label: 'GST Type' });
		gstTypeCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		var businessTypeCol = sublist.addField({ id: 'custpage_s_businesstype', type: serverWidget.FieldType.TEXT, label: 'Business Type' });
		businessTypeCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		var posIdCol = sublist.addField({ id: 'custpage_s_posid', type: serverWidget.FieldType.TEXT, label: 'Place of Supply ID' });
		posIdCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		var invTypeIdCol = sublist.addField({ id: 'custpage_s_invtypeid', type: serverWidget.FieldType.TEXT, label: 'Invoice Type ID' });
		invTypeIdCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		var baseAmtCol = sublist.addField({ id: 'custpage_s_baseamt', type: serverWidget.FieldType.TEXT, label: 'Base Amount' });
		baseAmtCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		var cgstRateCol = sublist.addField({ id: 'custpage_s_cgstrate', type: serverWidget.FieldType.TEXT, label: 'CGST Rate' });
		cgstRateCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		var sgstRateCol = sublist.addField({ id: 'custpage_s_sgstrate', type: serverWidget.FieldType.TEXT, label: 'SGST Rate' });
		sgstRateCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		var igstRateCol = sublist.addField({ id: 'custpage_s_igstrate', type: serverWidget.FieldType.TEXT, label: 'IGST Rate' });
		igstRateCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		sublist.addMarkAllButtons();

		var adjusted = actionObj == 'search' ? _getAdjustedLines(Subs) : null;
		if (adjusted && adjusted.billIds.length > 0) {
			var tranFilters = _getPaidBillFilters(adjusted.billIds);
			if (_dataValidation(vendorObj)) {
				tranFilters.push("AND", ["entity", "anyof", vendorObj]);
			}
			if (locationIds.length > 0) {
				tranFilters.push("AND", ["location", "anyof", locationIds]);
			}
			if (_dataValidation(gstinObj)) {
				tranFilters.push("AND", ["custbody_agtax_location_gstin_no", "anyof", gstinObj]);
			}
			if (_dataValidation(Subs)) {
				tranFilters.push("AND", ["subsidiary", "anyof", Subs]);
			}

			_setResultLines(sublist, tranFilters, adjusted.lines);
		}

		log.debug({ title: "remaining usage", details: scriptObj.getRemainingUsage() });
		context.response.writePage({ pageObject: form });
	}

	function _handlePost(context) {
		var reqObj = context.request;
		var subsParam = reqObj.parameters.custpage_subsidairys || '';
		var gstinParam = reqObj.parameters.custpage_gstin || '';

		// Ticked rows grouped per bill: bills[billId] = { header: first line's values, lines: [line values] }
		var bills = {};
		var lineCount = reqObj.getLineCount({ group: 'custpage_itc_list' });
		for (var ln = 0; ln < lineCount; ln++) {
			var isSelected = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_select', line: ln });
			if (isSelected != 'T') continue;

			var billId = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_billid', line: ln });
			var lineKey = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_linekey', line: ln });
			var vendorId = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_vendorid', line: ln });
			var locationId = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_locationid', line: ln });
			var accountId = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_accountid', line: ln });
			var gstType = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_gsttype', line: ln });
			var businessType = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_businesstype', line: ln });
			var placeOfSupply = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_posid', line: ln });
			var invoiceType = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_invtypeid', line: ln });
			var masterGstNo = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_gstin', line: ln });
			var baseAmount = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_baseamt', line: ln });
			var lineAmount = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_lineamt', line: ln });
			var cgstAmount = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_cgst', line: ln });
			var cgstRate = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_cgstrate', line: ln });
			var sgstAmount = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_sgst', line: ln });
			var sgstRate = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_sgstrate', line: ln });
			var igstAmount = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_igst', line: ln });
			var igstRate = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_igstrate', line: ln });

			var lineData = {
				billId: billId,
				lineKey: lineKey,
				vendorId: vendorId,
				subsidiary: subsParam,
				locationId: locationId,
				accountId: accountId,
				gstType: gstType,
				businessType: businessType,
				placeOfSupply: placeOfSupply,
				invoiceType: invoiceType,
				locationGstNo: gstinParam,
				masterGSTNo: masterGstNo,
				baseAmount: baseAmount,
				lineAmount: lineAmount,
				cgstAmount: cgstAmount,
				cgstRate: cgstRate,
				sgstAmount: sgstAmount,
				sgstRate: sgstRate,
				igstAmount: igstAmount,
				igstRate: igstRate
			};

			if (!bills[billId]) {
				bills[billId] = { header: lineData, lines: [] };
			}
			bills[billId].lines.push(lineData);
		}

		var createdIds = [];
		var postedLines = 0;
		var errors = [];
		var setupBySubsidiary = {};

		for (var postBillId in bills) {
			var billObj = bills[postBillId];

			try {
				var billSubsidiary = billObj.header.subsidiary;
				if (!setupBySubsidiary[billSubsidiary]) {
					setupBySubsidiary[billSubsidiary] = AGTAXLib.get_agtax_setup_subsidiary(billSubsidiary);
				}
				var gstTranId = _createGstTransaction(billObj.header, billObj.lines, setupBySubsidiary[billSubsidiary]);
				createdIds.push(gstTranId);
				postedLines += billObj.lines.length;
			} catch (e) {
				log.error({ title: "ITC Adjustment post failed for bill " + postBillId, details: e });
				errors.push("Bill " + postBillId + ": " + (e.message || e));
			}
		}

		var parts = [];
		if (createdIds.length > 0) {
			parts.push("ITC reversed for " + postedLines + " line(s) on GST Transaction(s) " + createdIds.join(", ") + ".");
		}
		if (errors.length > 0) {
			parts.push("Failed: " + errors.join(" | "));
		}
		if (parts.length === 0) {
			parts.push("No lines were selected.");
		}

		// Back to the first screen, only the result message is carried
		var redirectParams = {
			custpage_result: parts.join(" ")
		};
		if (errors.length > 0) {
			redirectParams.custpage_result_error = "T";
		}

		var scriptObj = runtime.getCurrentScript();
		redirect.toSuitelet({ scriptId: scriptObj.id, deploymentId: scriptObj.deploymentId, parameters: redirectParams });
	}

	function _setResultLines(sublist, tranFilters, adjustedLines) {
		var colGstin = search.createColumn({ name: "custbody_agtax_master_gstin_no", summary: search.Summary.GROUP });
		var colReceiver = search.createColumn({ name: "mainname", summary: search.Summary.GROUP });
		var colInvoiceType = search.createColumn({ name: "custbody_agtax_invoice_type", summary: search.Summary.GROUP });
		var colTranId = search.createColumn({ name: "tranid", summary: search.Summary.GROUP });
		var colTranNumber = search.createColumn({ name: "transactionnumber", summary: search.Summary.GROUP });
		var colTranDate = search.createColumn({ name: "trandate", summary: search.Summary.GROUP, sort: search.Sort.DESC });
		var colTotal = search.createColumn({ name: "total", summary: search.Summary.MAX });
		var colRate = search.createColumn({ name: "rate", join: "taxItem", summary: search.Summary.GROUP });
		var colLineAmount = search.createColumn({ name: "fxamount", summary: search.Summary.SUM });
		var colIgst = search.createColumn({ name: "custcol_agtax_igst_amount", summary: search.Summary.SUM });
		var colCgst = search.createColumn({ name: "custcol_agtax_cgst_amount", summary: search.Summary.SUM });
		var colSgst = search.createColumn({ name: "custcol_agtax_sgst_amount", summary: search.Summary.SUM });
		var colPos = search.createColumn({ name: "custbody_agtax_destination_code", summary: search.Summary.GROUP });
		var colInternalId = search.createColumn({ name: "internalid", summary: search.Summary.GROUP });
		var colLineKey = search.createColumn({ name: "lineuniquekey", summary: search.Summary.GROUP });
		var colVendor = search.createColumn({ name: "entity", summary: search.Summary.GROUP });
		var colLocation = search.createColumn({ name: "location", summary: search.Summary.GROUP });
		var colAccount = search.createColumn({ name: "account", summary: search.Summary.GROUP });
		var colGstType = search.createColumn({ name: "custbody_agtax_gst_type", summary: search.Summary.GROUP });
		var colBusinessType = search.createColumn({ name: "custbody_agtax_businesstype", summary: search.Summary.GROUP });
		var colBaseAmount = search.createColumn({ name: "custcol_agtax_baseamount", summary: search.Summary.SUM });
		var colCgstRate = search.createColumn({ name: "custcol_agtax_cgst_taxrate", summary: search.Summary.GROUP });
		var colSgstRate = search.createColumn({ name: "custcol_agtax_sgst_taxrate", summary: search.Summary.GROUP });
		var colIgstRate = search.createColumn({ name: "custcol_agtax_igst_taxrate", summary: search.Summary.GROUP });

		var tranSearch = search.create({
			type: "transaction",
			settings: [search.createSetting({ name: "consolidationtype", value: "NONE" })],
			filters: tranFilters,
			columns: [colGstin, colReceiver, colInvoiceType, colTranId, colTranNumber, colTranDate, colTotal, colRate, colLineAmount, colIgst, colCgst, colSgst, colPos, colInternalId, colLineKey, colVendor, colLocation, colAccount, colGstType, colBusinessType, colBaseAmount, colCgstRate, colSgstRate, colIgstRate]
		});

		var line = 0;
		var pagedData = tranSearch.runPaged({ pageSize: 1000 });
		for (var pr = 0; pr < pagedData.pageRanges.length; pr++) {
			var pageIndex = pagedData.pageRanges[pr].index;
			var page = pagedData.fetch({ index: pageIndex });
			for (var rw = 0; rw < page.data.length; rw++) {
				var result = page.data[rw];
				var billId = result.getValue(colInternalId);
				var lineKey = result.getValue(colLineKey);
				var adj = adjustedLines[billId + "_" + lineKey];
				if (!adj) continue;

				var gstinNo = _cleanText(result.getValue(colGstin));
				var receiverName = _cleanText(result.getText(colReceiver));
				var invoiceType = _cleanText(result.getText(colInvoiceType));
				var tranId = _cleanText(result.getValue(colTranId));
				var tranNumber = _cleanText(result.getValue(colTranNumber));
				var documentNo = tranId || tranNumber;
				var tranDate = _cleanText(result.getValue(colTranDate));
				var rate = _cleanNumber(result.getValue(colRate));
				var lineAmount = _cleanNumber(result.getValue(colLineAmount));
				var igstAmount = _cleanNumber(result.getValue(colIgst));
				var cgstAmount = _cleanNumber(result.getValue(colCgst));
				var sgstAmount = _cleanNumber(result.getValue(colSgst));
				var placeOfSupply = _cleanText(result.getText(colPos));
				var placeOfSupplyId = _cleanText(result.getValue(colPos));
				var invoiceTypeId = _cleanText(result.getValue(colInvoiceType));
				var vendorId = _cleanText(result.getValue(colVendor));
				var locationId = _cleanText(result.getValue(colLocation));
				var accountId = _cleanText(result.getValue(colAccount));
				var gstType = _cleanText(result.getValue(colGstType));
				var businessType = _cleanText(result.getValue(colBusinessType));
				var baseAmount = _cleanText(result.getValue(colBaseAmount));
				var cgstRate = _cleanText(result.getValue(colCgstRate));
				var sgstRate = _cleanText(result.getValue(colSgstRate));
				var igstRate = _cleanText(result.getValue(colIgstRate));
				var txnTotal = _cleanNumber(result.getValue(colTotal));

				// GST Transaction ki value pehle, khali ho to bill wali
				gstinNo = adj.gstin || gstinNo;
				invoiceType = adj.invoiceType || invoiceType;
				invoiceTypeId = adj.invoiceTypeId || invoiceTypeId;
				placeOfSupply = adj.pos || placeOfSupply;
				placeOfSupplyId = adj.posId || placeOfSupplyId;
				if (adj.igst || adj.cgst || adj.sgst) {
					igstAmount = String(_roundAmount(adj.igst));
					cgstAmount = String(_roundAmount(adj.cgst));
					sgstAmount = String(_roundAmount(adj.sgst));
				}

				_setSublistText(sublist, 'custpage_s_gstin', line, gstinNo);
				_setSublistText(sublist, 'custpage_s_receiver', line, receiverName);
				_setSublistText(sublist, 'custpage_s_invtype', line, invoiceType);
				_setSublistText(sublist, 'custpage_s_docno', line, documentNo);
				_setSublistText(sublist, 'custpage_s_date', line, tranDate);
				_setSublistText(sublist, 'custpage_s_txntotal', line, txnTotal);
				_setSublistText(sublist, 'custpage_s_rate', line, rate);
				_setSublistText(sublist, 'custpage_s_lineamt', line, lineAmount);
				_setSublistText(sublist, 'custpage_s_igst', line, igstAmount);
				_setSublistText(sublist, 'custpage_s_cgst', line, cgstAmount);
				_setSublistText(sublist, 'custpage_s_sgst', line, sgstAmount);
				_setSublistText(sublist, 'custpage_s_pos', line, placeOfSupply);
				sublist.setSublistValue({ id: 'custpage_s_billid', line: line, value: String(billId) });
				sublist.setSublistValue({ id: 'custpage_s_linekey', line: line, value: String(lineKey) });
				_setSublistText(sublist, 'custpage_s_vendorid', line, vendorId);
				_setSublistText(sublist, 'custpage_s_locationid', line, locationId);
				_setSublistText(sublist, 'custpage_s_accountid', line, accountId);
				_setSublistText(sublist, 'custpage_s_gsttype', line, gstType);
				_setSublistText(sublist, 'custpage_s_businesstype', line, businessType);
				_setSublistText(sublist, 'custpage_s_posid', line, placeOfSupplyId);
				_setSublistText(sublist, 'custpage_s_invtypeid', line, invoiceTypeId);
				_setSublistText(sublist, 'custpage_s_baseamt', line, baseAmount);
				_setSublistText(sublist, 'custpage_s_cgstrate', line, cgstRate);
				_setSublistText(sublist, 'custpage_s_sgstrate', line, sgstRate);
				_setSublistText(sublist, 'custpage_s_igstrate', line, igstRate);
				line++;
			}
		}
	}

	// One GST Transaction (ITC Reversal) per bill: every bill line is Dr total GST, Cr Input CGST / SGST / IGST
	function _createGstTransaction(header, lines, setup) {
		var gstTran = record.create({ type: "customtransaction_agtax_gst_transaction", isDynamic: true });

		gstTran.setValue({ fieldId: "subsidiary", value: header.subsidiary });
		gstTran.setValue({ fieldId: "trandate", value: new Date() });
		gstTran.setValue({ fieldId: "custbody_gst_adjustment_type", value: 3 });
		gstTran.setValue({ fieldId: "custbody_ags_createdfrom", value: header.billId });
		gstTran.setValue({ fieldId: "memo", value: "ITC reversal for Bill " + header.billId });

		if (_dataValidation(header.businessType)) {
			gstTran.setValue({ fieldId: "custbody_agtax_businesstype", value: header.businessType });
		}
		if (_dataValidation(header.placeOfSupply)) {
			gstTran.setValue({ fieldId: "custbody_agtax_destination_code", value: header.placeOfSupply });
		}
		if (_dataValidation(header.gstType)) {
			gstTran.setValue({ fieldId: "custbody_agtax_gst_type", value: header.gstType });
		}
		if (_dataValidation(header.invoiceType)) {
			gstTran.setValue({ fieldId: "custbody_agtax_invoice_type", value: header.invoiceType });
		}
		if (_dataValidation(header.locationGstNo)) {
			gstTran.setValue({ fieldId: "custbody_agtax_location_gstin_no", value: header.locationGstNo });
		}
		if (_dataValidation(header.masterGSTNo)) {
			gstTran.setValue({ fieldId: "custbody_agtax_master_gstin_no", value: header.masterGSTNo });
		}

		var linesAdded = 0;

		for (var ln = 0; ln < lines.length; ln++) {
			var billLine = lines[ln];
			var cgstAmount = _roundAmount(billLine.cgstAmount);
			var sgstAmount = _roundAmount(billLine.sgstAmount);
			var igstAmount = _roundAmount(billLine.igstAmount);
			var totalGst = Math.round((cgstAmount + sgstAmount + igstAmount) * 100) / 100;
			if (!totalGst) continue;

			if (!_dataValidation(billLine.accountId)) {
				throw new Error("Account not found for bill line " + billLine.lineKey);
			}

			var taxLines = [
				{ label: "CGST", amount: cgstAmount, rate: billLine.cgstRate, account: setup.input_CGST, amountField: "custcol_agtax_cgst_amount", rateField: "custcol_agtax_cgst_taxrate" },
				{ label: "SGST", amount: sgstAmount, rate: billLine.sgstRate, account: setup.input_SGST, amountField: "custcol_agtax_sgst_amount", rateField: "custcol_agtax_sgst_taxrate" },
				{ label: "IGST", amount: igstAmount, rate: billLine.igstRate, account: setup.input_IGST, amountField: "custcol_agtax_igst_amount", rateField: "custcol_agtax_igst_taxrate" }
			];
			_addGstTranLine(gstTran, header.vendorId, billLine, billLine.accountId, totalGst, 0, '', '', '');
			for (var tx = 0; tx < taxLines.length; tx++) {
				var taxLine = taxLines[tx];
				if (!taxLine.amount) continue;
				// Throwing stops the whole GST Transaction from being saved
				if (!_dataValidation(taxLine.account)) {
					throw new Error("Input " + taxLine.label + " account is not set in the AGTAX setup record");
				}
				_addGstTranLine(gstTran, header.vendorId, billLine, taxLine.account, 0, taxLine.amount, taxLine.amountField, taxLine.rateField, taxLine.rate);
			}
			linesAdded++;
		}

		if (linesAdded === 0) {
			throw new Error("No bill line with GST to adjust");
		}

		var gstTranId = gstTran.save({ enableSourcing: true, ignoreMandatoryFields: true });
		return gstTranId;
	}

	// Selected subsidiary ke ITC Adjustment GST Transactions, bill line wise
	function _getAdjustedLines(Subs) {
		var lines = {};
		var billIds = {};
		if (!_dataValidation(Subs)) {
			return { lines: lines, billIds: [] };
		}

		var pagedData = search.create({
			type: "customtransaction_agtax_gst_transaction",
			filters: [
				["subsidiary", "anyof", Subs],
				"AND", ["custbody_gst_adjustment_type", "anyof", "3"],
				"AND", ["custbody_ags_createdfrom", "noneof", "@NONE@"],
				"AND", ["custcol_agtax_transcationline", "isnotempty", ""]
			],
			columns: ["custbody_ags_createdfrom", "custcol_agtax_transcationline", "custbody_agtax_master_gstin_no",
				"custbody_agtax_invoice_type", "custbody_agtax_destination_code",
				"custcol_agtax_igst_amount", "custcol_agtax_cgst_amount", "custcol_agtax_sgst_amount"]
		}).runPaged({ pageSize: 1000 });

		pagedData.pageRanges.forEach(function (range) {
			pagedData.fetch({ index: range.index }).data.forEach(function (result) {
				var billId = result.getValue("custbody_ags_createdfrom");
				var lineKey = result.getValue("custcol_agtax_transcationline");
				if (!_dataValidation(billId) || !_dataValidation(lineKey)) return;

				var key = billId + "_" + lineKey;
				var row = lines[key] || (lines[key] = { igst: 0, cgst: 0, sgst: 0 });
				row.gstin = _cleanText(result.getValue("custbody_agtax_master_gstin_no"));
				row.invoiceType = _cleanText(result.getText("custbody_agtax_invoice_type"));
				row.invoiceTypeId = _cleanText(result.getValue("custbody_agtax_invoice_type"));
				row.pos = _cleanText(result.getText("custbody_agtax_destination_code"));
				row.posId = _cleanText(result.getValue("custbody_agtax_destination_code"));
				row.igst += _roundAmount(result.getValue("custcol_agtax_igst_amount"));
				row.cgst += _roundAmount(result.getValue("custcol_agtax_cgst_amount"));
				row.sgst += _roundAmount(result.getValue("custcol_agtax_sgst_amount"));
				billIds[billId] = true;
			});
		});

		return { lines: lines, billIds: Object.keys(billIds) };
	}

	function _getSubsidiaryGstins(subId) {
		var gstinList = [];
		if (!_dataValidation(subId)) {
			return gstinList;
		}

		try {
			var colName = search.createColumn({ name: "name" });

			var gstinSearch = search.create({
				type: "customrecord_ag_einv_master",
				filters: [
					["isinactive", "is", "F"],
					"AND",
					["custrecord_agtax_master_subsidiary", "anyof", subId]
				],
				columns: [colName]
			});

			var pagedData = gstinSearch.runPaged({ pageSize: 1000 });
			for (var pr = 0; pr < pagedData.pageRanges.length; pr++) {
				var pageIndex = pagedData.pageRanges[pr].index;
				var page = pagedData.fetch({ index: pageIndex });
				for (var rw = 0; rw < page.data.length; rw++) {
					var result = page.data[rw];
					var gstinValue = result.id;
					var gstinText = result.getValue(colName);
					gstinList.push({ value: gstinValue, text: gstinText });
				}
			}
		} catch (e) {
			// Leave the dropdown empty and still load the rest of the form
			log.error({ title: "GSTIN list load failed", details: e.message });
		}

		return gstinList;
	}

	function _getSubsidiaryVendors(subId) {
		var vendorList = [];
		if (!_dataValidation(subId)) {
			return vendorList;
		}

		try {
			var colEntityId = search.createColumn({ name: "entityid", sort: search.Sort.ASC });

			var vendorSearch = search.create({
				type: "vendor",
				filters: [
					["isinactive", "is", "F"],
					"AND",
					["subsidiary", "anyof", subId]
				],
				columns: [colEntityId]
			});

			var pagedData = vendorSearch.runPaged({ pageSize: 1000 });
			for (var pr = 0; pr < pagedData.pageRanges.length; pr++) {
				var pageIndex = pagedData.pageRanges[pr].index;
				var page = pagedData.fetch({ index: pageIndex });
				for (var rw = 0; rw < page.data.length; rw++) {
					var result = page.data[rw];
					var vendorValue = result.id;
					var vendorText = result.getValue(colEntityId);
					vendorList.push({ value: vendorValue, text: vendorText });
				}
			}
		} catch (e) {
			// Leave the dropdown empty and still load the rest of the form
			log.error({ title: "Vendor list load failed", details: e.message });
		}

		return vendorList;
	}

	function _getGstinLocations(gstinId) {
		var locationList = [];
		if (!_dataValidation(gstinId)) {
			return locationList;
		}

		try {
			var gstinFields = search.lookupFields({ type: "customrecord_ag_einv_master", id: gstinId, columns: ["custrecord_agtax_location"] });
			var linkedLocations = gstinFields.custrecord_agtax_location || [];
			var locationIds = [];
			for (var ll = 0; ll < linkedLocations.length; ll++) {
				var linkedId = linkedLocations[ll].value;
				locationIds.push(linkedId);
			}
			if (locationIds.length === 0) {
				return locationList;
			}

			var colName = search.createColumn({ name: "name" });

			var locationSearch = search.create({
				type: "location",
				filters: [
					["isinactive", "is", "F"],
					"AND",
					["internalid", "anyof", locationIds]
				],
				columns: [colName]
			});

			var pagedData = locationSearch.runPaged({ pageSize: 1000 });
			for (var pr = 0; pr < pagedData.pageRanges.length; pr++) {
				var pageIndex = pagedData.pageRanges[pr].index;
				var page = pagedData.fetch({ index: pageIndex });
				for (var rw = 0; rw < page.data.length; rw++) {
					var result = page.data[rw];
					var locationValue = result.id;
					var locationText = result.getValue(colName);
					locationList.push({ value: locationValue, text: locationText });
				}
			}
		} catch (e) {
			// Leave the dropdown empty and still load the rest of the form
			log.error({ title: "Location list load failed", details: e.message });
		}

		return locationList;
	}

	// ─── HELPERS ──────────────────────────────────────────────────────────────

	function _roundAmount(value) {
		var amount = parseFloat(value) || 0;
		return Math.round(amount * 100) / 100;
	}

	function _cleanText(value) {
		if (value == null || value == '- None -') {
			return '';
		}
		return value;
	}

	// Empty amounts show as 0
	function _cleanNumber(value) {
		var cleanValue = _cleanText(value);
		if (!cleanValue || cleanValue == '.00') {
			return '0';
		}
		return cleanValue;
	}

	function _setSublistText(sublist, fieldId, line, value) {
		if (value === '' || value == null) return;
		sublist.setSublistValue({ id: fieldId, line: line, value: String(value) });
	}

	function _addGstTranLine(gstTran, vendorId, billLine, accountId, debit, credit, amountFieldId, rateFieldId, taxRate) {
		gstTran.selectNewLine({ sublistId: "line" });
		gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: "account", value: accountId });
		if (debit) {
			gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: "debit", value: debit });
		}
		if (credit) {
			gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: "credit", value: credit });
		}
		if (_dataValidation(amountFieldId)) {
			gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: amountFieldId, value: credit });
			if (_dataValidation(taxRate)) {
				gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: rateFieldId, value: parseFloat(taxRate) });
			}
		}
		if (_dataValidation(vendorId)) {
			gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: "entity", value: vendorId });
		}
		if (_dataValidation(billLine.locationId)) {
			gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: "location", value: billLine.locationId });
		}
		var baseAmount = billLine.baseAmount || billLine.lineAmount;
		if (_dataValidation(baseAmount)) {
			gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: "custcol_agtax_baseamount", value: baseAmount });
		}
		// The bill line key hides this bill line from the report from now on; the bill itself is not changed
		gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: "custcol_agtax_transcationline", value: Number(billLine.lineKey) });
		gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: "custcol_agtax_itc_eligible", value: true });
		gstTran.commitLine({ sublistId: "line" });
	}

	// ITC Adjustment wale bills mein se Paid In Full
	function _getPaidBillFilters(billIds) {
		return [
			["type", "anyof", "VendBill"],
			"AND", ["internalid", "anyof", billIds],
			"AND", ["status", "anyof", "VendBill:B"],
			"AND", ["mainline", "is", "F"],
			"AND", ["taxline", "is", "F"]
		];
	}

	function _dataValidation(value) {
		if (value != 'null' && value != null && value != '' && value != undefined && value != 'undefined' && value != 'NaN' && value != '- None -') {
			return true;
		}
		else {
			return false;
		}
	}

	return {
		onRequest: onRequest
	};
});