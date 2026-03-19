sap.ui.define([
	"./DetailOA.controller",
	"sap/ui/model/json/JSONModel",	
	"../model/formatter",
	"fss/ssp/model/formatter",
], function (DetailsOA, JSONModel, formatter, sspFormatter) {
	"use strict";

	return DetailsOA.extend("au.gov.defence.roman.zfss.appr.controller.DetailPO", {

		formatter: formatter,
		sspFormatter: sspFormatter,

		/**
		 * 
		 */
		setDefaultValues: function(){
			this.mainWIEntitySet = "PurchaseOrderWIs";
			this.mainDocEntitySet = "PurchaseOrders";
			this.mainKey = "PoNumber";
			this.keyId = "2100";
			this.embeddedBindingMethod = "_bindViewPo";

			// bind this view to the matched object
			this.getRouter().getRoute("object_2100").attachPatternMatched(this._onObjectMatched, this);
			
			this.setModel(new JSONModel(), "ContractModel");
		},

		/**
		 * 
		 */
		getDocType: function(isContractOnly){
			return "poDoc";
		}

	});

});