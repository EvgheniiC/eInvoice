import unittest
from typing import Optional
from unittest.mock import Mock

from app.data_class.XmlInvoiceHeader import XmlInvoiceHeader
from app.helper_functions.einvoice_helper import get_xml_tree, read_xml_file_to_str
from app.helper_functions.vehicle_extract import (
    extract_license_number,
    extract_vin,
    is_valid_license_number,
    is_valid_vin,
)
from app.invoice_handler.xml_parser_header import get_xml_header
from app.schemas.invoice import InvoiceParseResponse
from app.services.invoice_service import InvoiceService

SAMPLE_FIXTURE: str = "xml_files/44236962_vw_workshop_notes.xml"
SAMPLE_VIN: str = "WVWZZZCJ6VD002082"
SAMPLE_PLATE: str = "SI-WP1067"

_CII_NOTES_ONLY: str = """<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
                          xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
                          xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocument>
    <ram:ID>NOTE-1</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime>
      <udt:DateTimeString format="102">20261222</udt:DateTimeString>
    </ram:IssueDateTime>
    <ram:IncludedNote>
      <ram:Content>#ZZZ#LICENCEPLATE=SI-WP1067</ram:Content>
    </ram:IncludedNote>
    <ram:IncludedNote>
      <ram:Content>#ZZZ#CHASSISNUMBER=WVWZZZCJ6VD002082</ram:Content>
    </ram:IncludedNote>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:BuyerReference>B2B</ram:BuyerReference>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>
"""

_UBL_NOTES_ONLY: str = """<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"
         xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2">
  <cbc:ID>NOTE-UBL-1</cbc:ID>
  <cbc:IssueDate>2026-12-22</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:Note>#ZZZ#LICENCEPLATE=M-BV 5710</cbc:Note>
  <cbc:Note>#ZZZ#CHASSISNUMBER=WVGZZZC11SY078194</cbc:Note>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
</Invoice>
"""

_CII_STANDARD_WINS: str = """<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
                          xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
                          xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocument>
    <ram:ID>STD-1</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime>
      <udt:DateTimeString format="102">20261222</udt:DateTimeString>
    </ram:IssueDateTime>
    <ram:IncludedNote>
      <ram:Content>#ZZZ#LICENCEPLATE=M-AB 1234</ram:Content>
    </ram:IncludedNote>
    <ram:IncludedNote>
      <ram:Content>#ZZZ#CHASSISNUMBER=WVGZZZC11SY078194</ram:Content>
    </ram:IncludedNote>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument>
        <ram:LineID>1</ram:LineID>
      </ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct>
        <ram:Name>SERVICE</ram:Name>
        <ram:ApplicableProductCharacteristic>
          <ram:Description>Fahrzeugidentifikationsnummer</ram:Description>
          <ram:Value>WVWZZZCJ6VD002082</ram:Value>
        </ram:ApplicableProductCharacteristic>
        <ram:ApplicableProductCharacteristic>
          <ram:Description>Nummernschild</ram:Description>
          <ram:Value>SI-WP1067</ram:Value>
        </ram:ApplicableProductCharacteristic>
      </ram:SpecifiedTradeProduct>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:AdditionalReferencedDocument>
        <ram:IssuerAssignedID>WVWZZZCJ6VD002082</ram:IssuerAssignedID>
        <ram:TypeCode>130</ram:TypeCode>
        <ram:ReferenceTypeCode>AKG</ram:ReferenceTypeCode>
      </ram:AdditionalReferencedDocument>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>
"""

_CII_INVALID_NOTES: str = """<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
                          xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100">
  <rsm:ExchangedDocument>
    <ram:ID>BAD-1</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IncludedNote>
      <ram:Content>#ZZZ#LICENCEPLATE=NOT-A-PLATE-VALUE</ram:Content>
    </ram:IncludedNote>
    <ram:IncludedNote>
      <ram:Content>#ZZZ#CHASSISNUMBER=SHORTVIN</ram:Content>
    </ram:IncludedNote>
    <ram:IncludedNote>
      <ram:Content>#ZZZ#CHASSISNUMBER=WVWZZZCJ6VD00208I</ram:Content>
    </ram:IncludedNote>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>
"""

_CII_LINE_NOTE_CHASSIS: str = """<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
                          xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100">
  <rsm:ExchangedDocument>
    <ram:ID>LINE-1</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument>
        <ram:LineID>1</ram:LineID>
        <ram:IncludedNote>
          <ram:Content>CHASSIS: ZCFCE35B305741779</ram:Content>
        </ram:IncludedNote>
      </ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct>
        <ram:Name>VAN</ram:Name>
      </ram:SpecifiedTradeProduct>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>
"""


class TestVehicleFromNotes(unittest.TestCase):
    def _parse_header(self, xml_text: str) -> XmlInvoiceHeader:
        header: XmlInvoiceHeader = XmlInvoiceHeader(invoice_id="vehicle-test")
        return get_xml_header(xml_text=xml_text, xml_invoice_data=header, logger=Mock())

    def _read_fixture(self, relative_path: str) -> str:
        xml_text: Optional[str] = read_xml_file_to_str(relative_path)
        if xml_text is None:
            self.skipTest(f"local fixture not present: {relative_path}")
        assert xml_text is not None
        return xml_text

    def test_vin_and_plate_validation(self) -> None:
        self.assertTrue(is_valid_vin(SAMPLE_VIN))
        self.assertFalse(is_valid_vin("SHORTVIN"))
        self.assertFalse(is_valid_vin("WVWZZZCJ6VD00208I"))
        self.assertTrue(is_valid_license_number(SAMPLE_PLATE))
        self.assertTrue(is_valid_license_number("M-BV 5710"))
        self.assertTrue(is_valid_license_number("M-GF 2095E"))
        self.assertFalse(is_valid_license_number("NOT-A-PLATE-VALUE"))

    def test_sample_invoice_reads_plate_and_vin(self) -> None:
        parsed: XmlInvoiceHeader = self._parse_header(self._read_fixture(SAMPLE_FIXTURE))
        self.assertEqual(parsed.invoice_number, "20016004932")
        self.assertEqual(parsed.vin, SAMPLE_VIN)
        self.assertEqual(parsed.license_number, SAMPLE_PLATE)

    def test_notes_fill_plate_and_vin_when_standard_fields_are_empty(self) -> None:
        parsed: XmlInvoiceHeader = self._parse_header(_CII_NOTES_ONLY)
        self.assertEqual(parsed.vin, SAMPLE_VIN)
        self.assertEqual(parsed.license_number, SAMPLE_PLATE)

    def test_ubl_notes_fill_plate_and_vin(self) -> None:
        parsed: XmlInvoiceHeader = self._parse_header(_UBL_NOTES_ONLY)
        self.assertEqual(parsed.vin, "WVGZZZC11SY078194")
        self.assertEqual(parsed.license_number, "M-BV 5710")

    def test_standard_fields_win_over_notes(self) -> None:
        parsed: XmlInvoiceHeader = self._parse_header(_CII_STANDARD_WINS)
        self.assertEqual(parsed.vin, SAMPLE_VIN)
        self.assertEqual(parsed.license_number, SAMPLE_PLATE)

    def test_invalid_note_values_are_ignored(self) -> None:
        parsed: XmlInvoiceHeader = self._parse_header(_CII_INVALID_NOTES)
        self.assertIsNone(parsed.vin)
        self.assertIsNone(parsed.license_number)

    def test_line_note_chassis_label_is_accepted(self) -> None:
        tree = get_xml_tree(_CII_LINE_NOTE_CHASSIS)
        self.assertEqual(extract_vin(tree), "ZCFCE35B305741779")
        self.assertIsNone(extract_license_number(tree))

    def test_invoice_without_vehicle_data_stays_empty(self) -> None:
        parsed: XmlInvoiceHeader = self._parse_header(
            self._read_fixture("xml_files/xml_text_from_zugpferd.xml")
        )
        self.assertIsNone(parsed.vin)
        self.assertIsNone(parsed.license_number)

    def test_parse_upload_returns_plate_and_vin(self) -> None:
        xml_text: str = self._read_fixture(SAMPLE_FIXTURE)
        result: InvoiceParseResponse = InvoiceService().parse_upload(
            filename="44236962_vw_workshop_notes.xml",
            content=xml_text.encode("utf-8"),
        )
        self.assertEqual(result.vin, SAMPLE_VIN)
        self.assertEqual(result.license_number, SAMPLE_PLATE)


if __name__ == "__main__":
    unittest.main()
