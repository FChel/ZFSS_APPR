sap.ui.define([
	"sap/ui/model/json/JSONModel",
	"sap/ui/core/syncStyleClass",	
	"sap/ui/comp/valuehelpdialog/ValueHelpDialog"
], function (JSONModel, syncStyleClass, ValueHelpDialog) {
	"use strict";

	return {
			
		/**
		 * 
		 */		
		open: function(oView, oModel, oEvent, sEntitySet, sKey, sCol1Label, sDesc, sCol2Label, sField3, sCol3Label, sTitle, sPlaceHolder){
			
			this.oInput1 = oEvent.getSource();
			
			// value help dialog			
			var that = this;
			this.oValueHelpDialog = new ValueHelpDialog({
				basicSearchText: oEvent.getSource().getValue(),
				title: sTitle,
				supportMultiselect: false,
				supportRanges: false,
				supportRangesOnly: false,
				key: sKey,
				descriptionKey: sDesc,
				stretch: sap.ui.Device.system.phone,

				ok: function(oControlEvent) {
					var oToken = oControlEvent.getParameter("tokens")[0];
					var sKey = oToken.getKey();
					var sText = oToken.getText();					

					that.oInput1.setValue(sKey);
					that.oInput1.setDescription(sText);					
					that.oValueHelpDialog.close();
				},

				cancel: function(oControlEvent) {
					that.oValueHelpDialog.close();
				},

				afterClose: function() {
					that.oValueHelpDialog.destroy();
				}		
			});
						
			// columns
			var oColModel = new sap.ui.model.json.JSONModel();
			oColModel.setData({
				cols: [{	
					label: sCol1Label,
					template: sKey
				},{
					label: sCol2Label,
					template: sDesc
				},{
					label: sCol3Label,
					template: sField3,
					demandPopin: true
				}]
			});
			this.oValueHelpDialog.getTable().setModel(oColModel, "columns");		
		
			// rows
			this.oValueHelpDialog.getTable().setModel(oModel);		
			if (this.oValueHelpDialog.getTable().bindRows) {
				this.oValueHelpDialog.getTable().bindRows("/" + sEntitySet);
			}	

			if (this.oValueHelpDialog.getTable().bindItems) {
				var oTable = this.oValueHelpDialog.getTable();

				oTable.bindAggregation("items", "/", function(sId, oContext) {
					var aCols = oTable.getModel("columns").getData().cols;

					return new sap.m.ColumnListItem({
						cells: aCols.map(function(column) {
							var colname = column.template;
							return new sap.m.Label({ text: "{" + colname + "}" });
						})
					});
				});
			}
			
			// filter bar
			var oFilterBar = new sap.ui.comp.filterbar.FilterBar({
				advancedMode: false,
				showGoOnFB: !sap.ui.Device.system.phone,
				search: function(oEvent) {		
					var sQuery = that.oValueHelpDialog.getFilterBar().getBasicSearchValue();
					var oBinding = that.oValueHelpDialog.getTable().getBinding("rows");
					var allFilters;
					if (sQuery) {
						var oFilter1 = [
							new sap.ui.model.Filter({ path:sDesc, operator: sap.ui.model.FilterOperator.Contains, value1: sQuery})
						];
						allFilters = new sap.ui.model.Filter(oFilter1, false);
						oBinding.filter(allFilters);						
					} else {
						oBinding.filter(allFilters);
						sap.m.MessageToast.show("Please enter search parameter");
					}				
				}
			});
			
			if (oFilterBar.setBasicSearch) {
				oFilterBar.setBasicSearch(new sap.m.SearchField({									
					showSearchButton: !sap.ui.Device.system.phone,
					placeholder: sPlaceHolder,
					search: function(event) {						
						that.oValueHelpDialog.getFilterBar().search();
					}
				}));
			}				
						
			this.oValueHelpDialog.setFilterBar(oFilterBar);
		
			// open vh
			syncStyleClass("sapUiSizeCompact", oView, this.oValueHelpDialog);
			
			try {
				this.oValueHelpDialog.open();
			
				if (that.oValueHelpDialog.getFilterBar().getBasicSearchValue() !== ""){
					that.oValueHelpDialog.getFilterBar().search();
				}
						
				this.oValueHelpDialog.update();
			}
			catch (oError) {
				sap.m.MessageToast.show("Error: " + oError.message); 
			}
		}
				
	};

});