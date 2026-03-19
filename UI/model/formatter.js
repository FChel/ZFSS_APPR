sap.ui.define([
  ] , function () {
  "use strict";

  return {
    /**
     * Checks if value is not empty
     * @public
     * @param {object} value value to check
     * @returns {boolean} true if not empty, false otherwise
     */
    isNotEmpty: function(value){
      if(!value){
        return false;
      }
      // if(!value && value !== false){
      //  return false;
      // }
      return true;
    },

    /**
     * Rounds the currency value to 2 digits
     *
     * @public
     * @param {string}
     *            sValue value to be formatted
     * @returns {string} formatted currency value with 2
     *          digits
     */
    currencyValue : function(sValue) {
      if (!sValue) {
        return "";
      }

      return parseFloat(sValue).toFixed(2);
    },

    /**
     * Returns ready for delegate approval text
     */
    readyforApprovalText : function(bReadyForApproval) {
      if (bReadyForApproval) {
        return "";
      } else {
        return "Not Ready for Delegate Approval";
      }
    },

    /**
     * Returns list approval state
     */
    approvalText : function(bApproved, bReadyForApproval, bRejected) {
      if (bApproved === true) {
        return "Approved";
      } else if (bReadyForApproval === true) {
        return "Awaiting Approval";
      } else if (bRejected === true) {
        return "Rejected";
      } else {
        return "Pending";
      }
    },

    /**
     * Returns list approval state
     */
    approvalState : function(bApproved, bReadyForApproval, bRejected) {
      if (bApproved === true) {
        return "Success";
      } else if (bReadyForApproval === true) {
        return "Warning";
      } else if (bRejected === true) {
        return "Error";
      } else {
        return "Information";
      }
    },

    /**
     *
     */
    reimbApprovalState : function(bApprMode, sStatus, sErrCode) {
      if (bApprMode) {
        if(sErrCode === 24){
          return "Error";
        }
        return "Warning";
      } else {

        if (sStatus
            && sStatus.substring(0, 8) === "Approved") {
          return "Success";
        } else {
          return "Error";
        }
      }
    },

    /**
     * Returns header title based on request mode
     *
     * @public
     * @param {bApprovalMode}
     *            approval mode flag
     * @returns {string} header text from the resource
     *          bundle
     */
    empSearchTitle : function(bApprovalMode) {
      var oResourceBundle = this.getResourceBundle();

      if (bApprovalMode) {
        return oResourceBundle
        .getText("forwardSubmitTitle");
      } else {
        return oResourceBundle
        .getText("reimburseSubmitTitle");
      }
    },

    /**
     * Returns header title based on request mode
     *
     * @public
     * @param {bApprovalMode}
     *            approval mode flag
     * @returns {string} header text from the resource
     *          bundle
     */
    empSearchLabel : function(bApprovalMode) {
      var oResourceBundle = this.getResourceBundle();

      if (bApprovalMode) {
        return oResourceBundle
        .getText("forwardApproverTitle");
      } else {
        return oResourceBundle
        .getText("selectApproverTitle");
      }
    },

    /**
     * Returns line count with label
     */
    lineCount : function(iCount) {
      var sTitle = "";
      if (iCount === 0) {

      } else {
        sTitle = "("
          if (iCount === 1) {
            sTitle += iCount + " Line";
          } else {
            sTitle += iCount + " Lines";
          }
        sTitle += ")";
      }
      return sTitle;
    },

    /**
     * Document state text (parked, posted)
     */
    docStateText: function (sDocStatus) {
      if (sDocStatus === "V") {
        return this.getResourceBundle().getText("parkedStatusText");
      } else if (sDocStatus === "") {
        return this.getResourceBundle().getText("postedStatusText");
      } else {
        return "";
      }
    },

    /**
     * Document state 'state' (parked=warning, posted=success)
     */
    docStateState: function (sDocStatus) {
      if (sDocStatus === "V") {
        return "Warning";
      } else if (sDocStatus === "") {
        return "Success";
      } else {
        return "Information";
      }
    },

    /**
     * Document amount
     */
    docAmount : function(fDebitAmt, fCreditAmt, sCurrency) {
      var fDebit = 0;
      var fCredit = 0;
      var fAmount = 0
      if (fDebitAmt) {
        fDebit = fDebitAmt;
      }
      if (fCreditAmt) {
        fCredit = fCreditAmt;
      }

      if (fDebit === fCredit) {
        fAmount = fDebit;
      } else {
        fAmount = fDebit - fCredit;
      }

      return this.formatter.currencyValue(fAmount,
          sCurrency);
    },

    /**
     * Document amount state
     */
    docAmountState : function(fDebitAmt, fCreditAmt) {
      var fDebit = 0;
      var fCredit = 0;
      if (fDebitAmt) {
        fDebit = fDebitAmt;
      }
      if (fCreditAmt) {
        fCredit = fCreditAmt;
      }

      if (fDebit === fCredit) {
        return "None";
      } else {
        return "Error";
      }
    },

    /**
     *
     */
    docKeyText : function(sCompCode, sDocNo, sFiscYear) {
      if (sCompCode && sDocNo && sFiscYear) {
        return sCompCode + "-" + sDocNo + "-"
        + sFiscYear;
      } else {
        return this.getResourceBundle().getText(
            "emptyDocNumberText");
      }
    },

    /**
     *
     */
    removeLeadingZero : function(sValue) {
      if (sValue) {
        sValue = sValue.toString();
        return sValue ? sValue.replace(/^0+/, '') : "";
      } else {
        return "";
      }
    },

    /**
     *
     */
    currencyValue : function(sValue, currency) {
      var temp = sValue;
      if (!temp) {
        temp = 0;
      }
      if (currency) {
        var oLocale = new sap.ui.core.Locale("en-AU");
        var oFormatOptions = {
            showMeasure : false,
            currencyCode : true,
            currencyContext : "standard"
        };
        var oCurrencyFormat = sap.ui.core.format.NumberFormat
        .getCurrencyInstance(oFormatOptions,
            oLocale);
        return oCurrencyFormat.format(temp, currency);
      }

      return parseFloat(temp).toFixed(2);
    },

    /**
     *
     */
    netPriceFormatter : function(netPrice, currency,
        unitPrice, unitQty) {
      var amount = (netPrice === undefined
          || netPrice === null || netPrice <= 0) ? unitPrice
              * unitQty
              : netPrice;
      return this.formatter.currencyValue(amount,
          currency);
    },

    /**
     * Formatter for Value Help input fields display.
     *
     * @public
     * @param {string}
     *            sKey Key value
     * @param {string}
     *            sDescription Description associated to the
     *            key
     * @returns {string} Formatted text
     */
    valueHelpDisplay : function(sKey, sDescription) {
      if (!sKey) {
        return "";
      }
      var tempKey = this.formatter.lineNumberFormatter ? this.formatter
          .lineNumberFormatter(sKey)
          : sKey;// removing leading zeros
          var tempDesc = this.formatter.lineNumberFormatter ? this.formatter
              .lineNumberFormatter(sDescription)
              : sDescription;//removing leading zeros

              return (tempDesc) ? tempKey + " ( " + tempDesc
                  + " )" : tempKey;
    },

    valueDisplay : function(sValue) {
      if (!sValue) {
        return "";
      }
      return this.lineNumberFormatter ? this
          .lineNumberFormatter(sValue) : sValue;//removing leading zeros
    },

    /**
     * Removes leading zeros of a number
     * @public
     * @param {string} sValue
     * @returns {string} formatted sValue
     */
    removeLeadingZeros : function(sValue) {
      if (!isNaN(Number(sValue))) {
        return Number(sValue);
      }
      return sValue;
    },

    /**
     * key val
     * @public
     * @param {string} sKey Key value
     * @param {string} sDescription Description associated to the key
     * @returns {string} Formatted text
     */
    keyValueDisplay : function(sKey, sValue) {
      if (!sKey) {
        return "";
      }
      var tempKey = this.formatter
      .removeLeadingZeros(sKey);

      return (sValue) ? sValue + " ( " + tempKey + " )"
          : tempKey;
    },

  };

});