/**
 * @NModuleScope SameAccount
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 */
define(['N/currentRecord'], function (currentRecord) {

	// Subsidiary -> reload GSTINs and Vendors, GSTIN -> reload Locations
	function fieldChanged(context) {
		var rec = context.currentRecord;
		var fieldId = context.fieldId;

		if (fieldId !== 'custpage_subsidairys' && fieldId !== 'custpage_gstin') return;

		var suiteletURL = rec.getValue({ fieldId: 'custpage_suitelet_url' });

		var locationField = rec.getField({ fieldId: 'custpage_location' });
		if (locationField) locationField.removeSelectOption({ value: null });

		if (fieldId === 'custpage_subsidairys') {
			var subId = rec.getValue({ fieldId: 'custpage_subsidairys' });
			var gstinField = rec.getField({ fieldId: 'custpage_gstin' });
			var vendorField = rec.getField({ fieldId: 'custpage_vendor' });
			if (vendorField) vendorField.removeSelectOption({ value: null });
			if (!gstinField) return;

			gstinField.removeSelectOption({ value: null });
			if (!subId || !suiteletURL) return;

			_loadOptions(suiteletURL, { keyword: 'GET_GSTINS', subId: subId }, gstinField, true);
			if (vendorField) _loadOptions(suiteletURL, { keyword: 'GET_VENDORS', subId: subId }, vendorField, true);
		} else {
			var gstinId = rec.getValue({ fieldId: 'custpage_gstin' });
			if (!locationField || !gstinId || !suiteletURL) return;

			_loadOptions(suiteletURL, { keyword: 'GET_LOCATIONS', gstinId: gstinId }, locationField, false);
		}
	}

	// Reverse ITC is a submit button: blocked unless at least one row is ticked
	function saveRecord(context) {
		var rec = context.currentRecord;
		var lineCount = rec.getLineCount({ sublistId: 'custpage_itc_list' });

		var hasSelected = false;
		for (var ln = 0; ln < lineCount; ln++) {
			var isSelected = rec.getSublistValue({ sublistId: 'custpage_itc_list', fieldId: 'custpage_select', line: ln });
			if (isSelected === true || isSelected === 'T') {
				hasSelected = true;
				break;
			}
		}
		if (!hasSelected) {
			alert('Please select at least one row to reverse ITC.');
			return false;
		}

		// Post uses the Subsidiary and GSTIN on the form, so they must still match the ones searched
		var pageParams = new URLSearchParams(window.location.search);
		var searchedSubs = pageParams.get('subs');
		var searchedGstin = pageParams.get('gstinnum');
		var subs = rec.getValue({ fieldId: 'custpage_subsidairys' });
		var gstinnum = rec.getValue({ fieldId: 'custpage_gstin' });
		if (searchedSubs != subs || searchedGstin != gstinnum) {
			alert('Subsidiary or GSTIN was changed after Search. Please click Search again before reversing ITC.');
			return false;
		}

		return true;
	}

	// Search button: reloads the Suitelet with the chosen filters, the server fills the Results list
	function fieldData() {
		var rec = currentRecord.get();
		var subs = rec.getValue({ fieldId: 'custpage_subsidairys' });
		var gstinnum = rec.getValue({ fieldId: 'custpage_gstin' });

		if (!subs || !gstinnum) {
			alert('Please select Subsidiary and Gstin before searching.');
			return;
		}

		var vendor = rec.getValue({ fieldId: 'custpage_vendor' }) || '';
		var locationIds = rec.getValue({ fieldId: 'custpage_location' }) || [];
		var location = locationIds.join(',');
		var suiteletURL = rec.getValue({ fieldId: 'custpage_suitelet_url' });

		var searchURL = suiteletURL +
			'&custpage_action=search' +
			'&subs=' + encodeURIComponent(subs) +
			'&gstinnum=' + encodeURIComponent(gstinnum) +
			'&custId=' + encodeURIComponent(vendor) +
			'&locationId=' + encodeURIComponent(location);

		window.onbeforeunload = null;
		window.location.href = searchURL;
	}

	// ─── HELPERS ──────────────────────────────────────────────────────────────

	function _addOptions(field, response, keyword, addBlankOption) {
		try {
			var optionList = JSON.parse(response);
			if (addBlankOption) field.insertSelectOption({ value: '', text: '' });
			for (var op = 0; op < optionList.length; op++) {
				var optionValue = optionList[op].value;
				var optionText = optionList[op].text;
				field.insertSelectOption({ value: optionValue, text: optionText });
			}
		} catch (e) {
			console.error('Failed to read options for ' + keyword, e);
			alert('Unable to load options. Please refresh the page and try again.');
		}
	}

	// Fills a dropdown with the [{value, text}] list returned by the Suitelet
	function _loadOptions(suiteletURL, ajaxData, field, addBlankOption) {
		jQuery.ajax({
			url: suiteletURL,
			data: ajaxData,
			success: function (response) {
				_addOptions(field, response, ajaxData.keyword, addBlankOption);
			},
			error: function () {
				alert('Unable to load options. Please refresh the page and try again.');
			}
		});
	}

	return {
		fieldChanged: fieldChanged,
		saveRecord: saveRecord,
		fieldData: fieldData
	};
});