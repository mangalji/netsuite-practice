/**
 *@NApiVersion 2.1
 *@NScriptType Suitelet
 *@NModuleScope SameAccount
 **/

/*************************************************************
 * File Header
 * Script Type: Suitelet
 * Script Name: AGTAX ITC Reversal
 * File Name  : sut_agtax_itx_reversal_raj.js
 ************************************************************/

define(['N/record', 'N/ui/serverWidget', 'N/url', 'N/search', 'N/runtime', './AGTAX_Library.js', 'N/ui/message'], function (record, serverWidget, url, search, runtime, AGTAXLib, message) {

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
				'An error occurred in ITC Reversal: ' + errorMessage + '</div>');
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

		var form = serverWidget.createForm({ title: "ITC Reversal" });
		var scriptObj = runtime.getCurrentScript();
		form.clientScriptModulePath = './cli_agtax_itc_reversal.js';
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
			log.error({ title: 'Subsidiary list load failed', details: e.message });
		}
		if (_dataValidation(Subs)) {
			subs.defaultValue = Subs;
		} else if (subsid_arr.length === 1) {
			subs.defaultValue = subsid_arr[0];
			Subs = subsid_arr[0];
		}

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
		form.addSubmitButton({ id: 'custpage_post', label: "Reverse ITC" });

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

		['custpage_s_gsttranid', 'custpage_s_linekey'].forEach(function (fieldId) {
			var hiddenCol = sublist.addField({ id: fieldId, type: serverWidget.FieldType.TEXT, label: fieldId });
			hiddenCol.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
		});
		sublist.addMarkAllButtons();

		if (actionObj == 'search' && _dataValidation(Subs)) {
			var filters = [
				["subsidiary", "anyof", Subs],
				"AND", ["custbody_gst_adjustment_type", "anyof", "3"],
				"AND", ["custbody_ags_createdfrom.status", "anyof", "VendBill:B"],
				"AND", ["custbody_agtax_gst_reversal", "anyof", "@NONE@"],
				"AND", ["custcol_agtax_transcationline", "isnotempty", ""]
			];
			if (_dataValidation(gstinObj)) {
				filters.push("AND", ["custbody_agtax_location_gstin_no", "anyof", gstinObj]);
			}
			if (_dataValidation(vendorObj)) {
				filters.push("AND", ["entity", "anyof", vendorObj]);
			}
			if (locationIds.length > 0) {
				filters.push("AND", ["location", "anyof", locationIds]);
			}

			try {
				_setResultLines(sublist, _getAdjustedRows(filters));
			} catch (e) {
				log.error({ title: "Search failed", details: e });
				form.addPageInitMessage({ type: message.Type.ERROR, title: 'ITC Reversal', message: 'Search failed: ' + (e.message || e) });
			}
		}

		context.response.writePage({ pageObject: form });
	}

	function _handlePost(context) {
		var reqObj = context.request;
		var scriptObj = runtime.getCurrentScript();
		var createdIds = [];
		var errors = [];
		var lineCount = reqObj.getLineCount({ group: 'custpage_itc_list' });
		for (var ln = 0; ln < lineCount; ln++) {
			if (reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_select', line: ln }) != 'T') continue;

			var gstTranId = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_gsttranid', line: ln });
			var lineKey = reqObj.getSublistValue({ group: 'custpage_itc_list', name: 'custpage_s_linekey', line: ln });
		
			try {
				var newId = _copyAsReversal(gstTranId, lineKey);
				createdIds.push(newId);

				try {
					record.submitFields({
						type: "customtransaction_agtax_gst_transaction",
						id: gstTranId,
						values: { custbody_agtax_gst_reversal: newId },
						options: { ignoreMandatoryFields: true }
					});
				} catch (linkError) {
					log.error({ title: "Back reference failed for GST Transaction " + gstTranId, details: linkError });
					errors.push("GST Transaction " + gstTranId + ": reversal " + newId + " was created but the reference on the original could not be set, do not reverse this line again");
				}
			} catch (e) {
				log.error({ title: "ITC Reversal failed for GST Transaction " + gstTranId, details: e });
				errors.push("GST Transaction " + gstTranId + ": " + (e.message || e));
			}
		}
		context.response.writePage({ pageObject: _buildResultsForm(createdIds, errors, scriptObj) });
	}

	function _buildResultsForm(createdIds, errors, scriptObj) {
		var form = serverWidget.createForm({ title: 'ITC Reversal Completed' });

		if (createdIds.length > 0) {
			form.addPageInitMessage({ type: message.Type.CONFIRMATION, title: 'ITC Reversal', message: createdIds.length + ' ITC Reversal transaction(s) created.' });
		}

		if (errors.length > 0) {
		   form.addPageInitMessage({ type: message.Type.ERROR, title: 'ITC Reversal', message: errors.join(' | ') });
		}

		var backUrl = url.resolveScript({ scriptId: scriptObj.id, deploymentId: scriptObj.deploymentId });
		var backField = form.addField({ id: 'custpage_back', type: serverWidget.FieldType.INLINEHTML, label: ' ' });
		backField.defaultValue = '<a href="' + backUrl + '" style="display:inline-block;padding:6px 14px;background:#e8e8e8;border:1px solid #b5b5b5;border-radius:3px;color:#222;text-decoration:none;">Back to ITC Reversal</a>';

		if (createdIds.length === 0) {
			form.addField({ id: 'custpage_empty', type: serverWidget.FieldType.INLINEHTML, label: ' ' })
				.defaultValue = '<p style="font-size:14px;">No ITC Reversal transactions were created.</p>';
			return form;
		}

		var sublist = form.addSublist({ id: 'custpage_results_sublist', type: serverWidget.SublistType.LIST, label: createdIds.length + ' ITC Reversal(s) Created' });
		sublist.addField({ id: 'custpage_col_internalid', type: serverWidget.FieldType.TEXT, label: 'Internal ID' });
		sublist.addField({ id: 'custpage_col_docnum', type: serverWidget.FieldType.TEXT, label: 'Document Number' });
		sublist.addField({ id: 'custpage_col_vendor', type: serverWidget.FieldType.TEXT, label: 'Vendor Name' });
		sublist.addField({ id: 'custpage_col_date', type: serverWidget.FieldType.TEXT, label: 'Date' });
		sublist.addField({ id: 'custpage_col_subsidiary', type: serverWidget.FieldType.TEXT, label: 'Subsidiary' });

		var created = {};
		try{
			search.create({
				type: "customtransaction_agtax_gst_transaction",
				filters: [["internalid", "anyof", createdIds]],
				columns: ["tranid", "entity", "trandate", "subsidiary"]
			}).run().each(function (result) {
				var row = created[result.id] || (created[result.id] = {
					docNo: _cleanText(result.getValue("tranid")) || String(result.id),
					vendor: '',
					date: _cleanText(result.getValue("trandate")),
					subsidiary: _cleanText(result.getText("subsidiary"))
				});
				row.vendor = row.vendor || _cleanText(result.getText("entity"));
				return true;
			});
		} catch(e){
			log.error({ title: "Created record details could not be loaded", details: e });
			form.addPageInitMessage({ type: message.Type.ERROR, title: 'ITC Reversal', message: 'Details of the created records could not be loaded: ' + (e.message || e) });
		}

		createdIds.forEach(function (id, line) {
			var row = created[id] || { docNo: String(id), vendor: '', date: '', subsidiary: '' };
			var recordUrl = url.resolveRecord({ recordType: "customtransaction_agtax_gst_transaction", recordId: id, isEditMode: false });
			var docLink = '<a href="' + recordUrl + '" target="_blank" style="color:#0066cc;text-decoration:none;">' + _escapeHtml(row.docNo) + '</a>';

			_setSublistText(sublist, 'custpage_col_internalid', line, id);
			_setSublistText(sublist, 'custpage_col_docnum', line, docLink);
			_setSublistText(sublist, 'custpage_col_vendor', line, row.vendor);
			_setSublistText(sublist, 'custpage_col_date', line, row.date);
			_setSublistText(sublist, 'custpage_col_subsidiary', line, row.subsidiary);
		});

		return form;
	}

	function _copyAsReversal(sourceId, lineKey) {
		var gstTran = record.copy({ type: "customtransaction_agtax_gst_transaction", id: sourceId, isDynamic: true });

		var existingReversal = gstTran.getValue({ fieldId: "custbody_agtax_gst_reversal" });
		if (existingReversal) {
			throw new Error("Already reversed (GST Transaction " + existingReversal + ")");
		}

		gstTran.setValue({ fieldId: "trandate", value: new Date() });
		gstTran.setValue({ fieldId: "custbody_gst_adjustment_type", value: 6 });
		gstTran.setValue({ fieldId: "custbody_agtax_gst_reversal", value: sourceId });
		gstTran.setValue({ fieldId: "memo", value: "ITC Reversal of GST Transaction " + sourceId });

		for (var ln = gstTran.getLineCount({ sublistId: "line" }) - 1; ln >= 0; ln--) {
			var key = gstTran.getSublistValue({ sublistId: "line", fieldId: "custcol_agtax_transcationline", line: ln });
			if (String(key) !== String(lineKey)) {
				gstTran.removeLine({ sublistId: "line", line: ln });
				continue;
			}
			gstTran.selectLine({ sublistId: "line", line: ln });
			var debit = gstTran.getCurrentSublistValue({ sublistId: "line", fieldId: "debit" });
			var credit = gstTran.getCurrentSublistValue({ sublistId: "line", fieldId: "credit" });
			gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: "debit", value: '' });
			gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: "credit", value: '' });
			if (credit) gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: "debit", value: credit });
			if (debit) gstTran.setCurrentSublistValue({ sublistId: "line", fieldId: "credit", value: debit });
			gstTran.commitLine({ sublistId: "line" });
		}

		if (gstTran.getLineCount({ sublistId: "line" }) === 0) {
			throw new Error("Selected bill line not found");
		}

		return gstTran.save({ enableSourcing: true, ignoreMandatoryFields: true });
	}

	function _setResultLines(sublist, rows) {
		var line = 0;

		rows.forEach(function (row) {
			var rate = row.igstRate + row.cgstRate + row.sgstRate;
			var values = {
				custpage_s_gstin: row.gstin,
				custpage_s_receiver: row.receiver,
				custpage_s_invtype: row.invoiceType,
				custpage_s_docno: row.documentNo,
				custpage_s_date: row.date,
				custpage_s_rate: rate ? rate.toFixed(2) : '0',
				custpage_s_lineamt: String(_roundAmount(row.lineAmount)),
				custpage_s_igst: String(_roundAmount(row.igst)),
				custpage_s_cgst: String(_roundAmount(row.cgst)),
				custpage_s_sgst: String(_roundAmount(row.sgst)),
				custpage_s_pos: row.pos,
				custpage_s_gsttranid: row.gstTranId,
				custpage_s_linekey: row.lineKey
			};
			for (var fieldId in values) {
				_setSublistText(sublist, fieldId, line, values[fieldId]);
			}
			line++;
		});
	}

	function _getAdjustedRows(filters) {
		var rows = {};

		var pagedData = search.create({
			type: "customtransaction_agtax_gst_transaction",
			filters: filters,
			columns: [search.createColumn({ name: "trandate", sort: search.Sort.DESC }),
				"tranid", "entity",
				"custbody_agtax_master_gstin_no",
				"custbody_agtax_invoice_type", "custbody_agtax_destination_code",
				"custcol_agtax_transcationline", "custcol_agtax_baseamount",
				"custcol_agtax_igst_amount", "custcol_agtax_cgst_amount", "custcol_agtax_sgst_amount",
				"custcol_agtax_igst_taxrate", "custcol_agtax_cgst_taxrate", "custcol_agtax_sgst_taxrate"]
		}).runPaged({ pageSize: 1000 });

		pagedData.pageRanges.forEach(function (range) {
			pagedData.fetch({ index: range.index }).data.forEach(function (result) {
				var lineKey = result.getValue("custcol_agtax_transcationline");
				var key = result.id + "_" + lineKey;
				var row = rows[key] || (rows[key] = {
					gstTranId: result.id,
					lineKey: lineKey,
					gstin: _cleanText(result.getValue("custbody_agtax_master_gstin_no")),
					invoiceType: _cleanText(result.getText("custbody_agtax_invoice_type")),
					pos: _cleanText(result.getText("custbody_agtax_destination_code")),
					documentNo: _cleanText(result.getValue("tranid")),
					date: _cleanText(result.getValue("trandate")),
					receiver: '', lineAmount: 0,
					igst: 0, cgst: 0, sgst: 0,
					igstRate: 0, cgstRate: 0, sgstRate: 0
				});

				row.receiver = row.receiver || _cleanText(result.getText("entity"));
				row.lineAmount = row.lineAmount || _roundAmount(result.getValue("custcol_agtax_baseamount"));
				["igst", "cgst", "sgst"].forEach(function (tax) {
					row[tax] += _roundAmount(result.getValue("custcol_agtax_" + tax + "_amount"));
					row[tax + "Rate"] = row[tax + "Rate"] || parseFloat(result.getValue("custcol_agtax_" + tax + "_taxrate")) || 0;
				});
			});
		});

		return Object.keys(rows).map(function (key) { return rows[key]; });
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

	function _escapeHtml(value) {
		return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
	}

	function _setSublistText(sublist, fieldId, line, value) {
		if (value === '' || value == null) return;
		sublist.setSublistValue({ id: fieldId, line: line, value: String(value) });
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