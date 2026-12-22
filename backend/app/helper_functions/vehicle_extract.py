"""Extract and validate VIN and licence-plate values from invoice XML."""

from __future__ import annotations

import re
from typing import Iterable, List, Optional, Sequence, Tuple
from xml.etree.ElementTree import Element

_VIN_RE: re.Pattern[str] = re.compile(r"^[A-HJ-NPR-Z0-9]{17}$")
_VIN_IN_TEXT_RE: re.Pattern[str] = re.compile(r"\b[A-HJ-NPR-Z0-9]{17}\b")
_VIN_NOTE_RE: re.Pattern[str] = re.compile(
    r"(?:CHASSISNUMBER|CHASSIS|VIN|FAHRGESTELLNUMMER|"
    r"FAHRZEUGIDENTIFIKATIONSNUMMER)\s*[:=]\s*([A-HJ-NPR-Z0-9]{17})",
    re.IGNORECASE,
)
_PLATE_NOTE_RE: re.Pattern[str] = re.compile(
    r"(?:LICEN[CS]E[\s_-]*PLATE|KENNZEICHEN|NUMMERNSCHILD|"
    r"LICENSE[\s_-]*NUMBER)\s*[:=]\s*"
    r"([A-ZÄÖÜ]{1,3}[-\s][A-Z]{1,2}[-\s]?\d{1,4}[EH]?)",
    re.IGNORECASE,
)
_GERMAN_PLATE_RE: re.Pattern[str] = re.compile(
    r"^[A-ZÄÖÜ]{1,3}[-\s][A-Z]{1,2}[-\s]?\d{1,4}[EH]?$",
    re.IGNORECASE,
)
_VIN_CHARACTERISTIC_NAMES: Tuple[str, ...] = (
    "fahrzeugidentifikationsnummer",
    "fahrgestellnummer",
    "chassisnumber",
    "chassis",
    "vin",
)
_PLATE_CHARACTERISTIC_NAMES: Tuple[str, ...] = (
    "nummernschild",
    "kennzeichen",
    "licence plate",
    "license plate",
    "licenceplate",
    "licenseplate",
)
_NOTE_PATHS: Tuple[str, ...] = (".//IncludedNote/Content", ".//Note")
_OBJECT_ID_TYPE_CODE: str = "130"
_OBJECT_ID_SCHEME: str = "AKG"


def extract_vin(xml_tree: Optional[Element]) -> Optional[str]:
    """Return a validated VIN from standard fields, then from notes."""
    if xml_tree is None:
        return None

    standard_vin: Optional[str] = _first_valid_vin(_standard_vin_candidates(xml_tree))
    if standard_vin is not None:
        return standard_vin
    return _vin_from_notes(_note_texts(xml_tree))


def extract_license_number(xml_tree: Optional[Element]) -> Optional[str]:
    """Return a validated licence plate from standard fields, then from notes."""
    if xml_tree is None:
        return None

    standard_plate: Optional[str] = _first_valid_plate(
        _characteristic_values(xml_tree, _PLATE_CHARACTERISTIC_NAMES)
    )
    if standard_plate is not None:
        return standard_plate
    return _plate_from_notes(_note_texts(xml_tree))


def normalize_vin(value: Optional[str]) -> Optional[str]:
    """Uppercase and strip a VIN candidate; return None when empty."""
    if value is None:
        return None
    normalized: str = value.strip().upper()
    return normalized or None


def is_valid_vin(value: Optional[str]) -> bool:
    """True when the value is a 17-character ISO 3779 VIN."""
    normalized: Optional[str] = normalize_vin(value)
    return normalized is not None and _VIN_RE.fullmatch(normalized) is not None


def normalize_license_number(value: Optional[str]) -> Optional[str]:
    """Trim a licence-plate candidate and collapse inner whitespace."""
    if value is None:
        return None
    collapsed: str = re.sub(r"\s+", " ", value.strip())
    return collapsed.upper() if collapsed else None


def is_valid_license_number(value: Optional[str]) -> bool:
    """True when the value matches a German licence-plate pattern."""
    normalized: Optional[str] = normalize_license_number(value)
    return normalized is not None and _GERMAN_PLATE_RE.fullmatch(normalized) is not None


def _standard_vin_candidates(xml_tree: Element) -> List[str]:
    candidates: List[str] = []
    candidates.extend(_object_identifier_values(xml_tree))
    candidates.extend(_characteristic_values(xml_tree, _VIN_CHARACTERISTIC_NAMES))
    return candidates


def _object_identifier_values(xml_tree: Element) -> List[str]:
    """Collect BT-18 invoiced-object identifiers (CII and UBL)."""
    values: List[str] = []
    for node in xml_tree.findall(".//AdditionalReferencedDocument"):
        type_code: Optional[str] = _child_text(node, "TypeCode")
        scheme: Optional[str] = _child_text(node, "ReferenceTypeCode")
        value: Optional[str] = _child_text(node, "IssuerAssignedID")
        if value and _is_object_identifier(type_code, scheme):
            values.append(value)

    for node in xml_tree.findall(".//AdditionalDocumentReference"):
        type_code = _child_text(node, "DocumentTypeCode")
        id_element: Optional[Element] = node.find("ID")
        scheme = id_element.get("schemeID") if id_element is not None else None
        value = _element_text(id_element)
        if value and _is_object_identifier(type_code, scheme):
            values.append(value)
    return values


def _is_object_identifier(
    type_code: Optional[str], scheme: Optional[str]
) -> bool:
    if type_code == _OBJECT_ID_TYPE_CODE:
        return True
    return (scheme or "").strip().upper() == _OBJECT_ID_SCHEME


def _characteristic_values(
    xml_tree: Element, names: Sequence[str]
) -> List[str]:
    values: List[str] = []
    for prop in xml_tree.findall(".//ApplicableProductCharacteristic"):
        description: Optional[str] = _child_text(prop, "Description")
        value: Optional[str] = _child_text(prop, "Value")
        if value and _name_matches(description, names):
            values.append(value)
    for prop in xml_tree.findall(".//AdditionalItemProperty"):
        name: Optional[str] = _child_text(prop, "Name")
        value = _child_text(prop, "Value")
        if value and _name_matches(name, names):
            values.append(value)
    return values


def _name_matches(label: Optional[str], names: Sequence[str]) -> bool:
    if not label:
        return False
    normalized: str = re.sub(r"\s+", " ", label.strip().lower())
    return any(name in normalized for name in names)


def _note_texts(xml_tree: Element) -> List[str]:
    texts: List[str] = []
    seen: set[str] = set()
    for path in _NOTE_PATHS:
        for node in xml_tree.findall(path):
            text: Optional[str] = _element_text(node)
            if text and text not in seen:
                seen.add(text)
                texts.append(text)
    return texts


def _vin_from_notes(notes: Sequence[str]) -> Optional[str]:
    keyed: Optional[str] = _first_valid_vin(_keyed_vin_matches(notes))
    if keyed is not None:
        return keyed
    unlabeled: List[str] = []
    for note in notes:
        unlabeled.extend(_VIN_IN_TEXT_RE.findall(note.upper()))
    return _first_valid_vin(unlabeled)


def _keyed_vin_matches(notes: Sequence[str]) -> List[str]:
    matches: List[str] = []
    for note in notes:
        found: Optional[re.Match[str]] = _VIN_NOTE_RE.search(note)
        if found:
            matches.append(found.group(1))
    return matches


def _plate_from_notes(notes: Sequence[str]) -> Optional[str]:
    matches: List[str] = []
    for note in notes:
        found: Optional[re.Match[str]] = _PLATE_NOTE_RE.search(note)
        if found:
            matches.append(found.group(1))
    return _first_valid_plate(matches)


def _first_valid_vin(candidates: Iterable[str]) -> Optional[str]:
    for candidate in candidates:
        normalized: Optional[str] = normalize_vin(candidate)
        if is_valid_vin(normalized):
            return normalized
    return None


def _first_valid_plate(candidates: Iterable[str]) -> Optional[str]:
    for candidate in candidates:
        normalized: Optional[str] = normalize_license_number(candidate)
        if is_valid_license_number(normalized):
            return normalized
    return None


def _child_text(element: Element, tag: str) -> Optional[str]:
    return _element_text(element.find(tag))


def _element_text(element: Optional[Element]) -> Optional[str]:
    if element is None or element.text is None:
        return None
    text: str = element.text.strip()
    return text or None
