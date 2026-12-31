import { pageWindow, setInputValue, setSelectValue, sleep, waitForAjax } from '../core/dom.js';
import { createFormFillerWidget } from '../core/widget.js';

const DEFAULTS = {
  firstname: '',
  middlename: '',
  lastname: '',
  salutation: '',
  birthMonth: '',
  birthDay: '',
  birthYear: '',
  mobileNumber: '',
  email: '',
  homeAreaCode: '',
  telephone: '',
  homeAddress: {
    street: '',
    subdivision: '',
    country: 'Philippines',
    province: 'Metro Manila',
    city: '',
    barangay: '',
    zipCode: '',
    homeOwnership: '',
    lengthOfStayYears: '',
    lengthOfStayMonths: '',
  },
  alternateAddress: {
    hasAlternateAddress: false,
    street: '',
    subdivision: '',
    country: 'Philippines',
    province: 'Metro Manila',
    city: '',
    barangay: '',
    zipCode: '',
  },
  personalDetails: {
    countryOfBirth: 'PHILIPPINES',
    citizenship: 'FILIPINO',
    gender: '1',
    civilStatus: '1',
  },
  idDetails: {
    idType: 'Philippine Identification System or PhilID and ePhilID',
    idNumber: '',
  },
};

const SCHEMA = [
  {
    title: 'Personal Details',
    defaultOpen: true,
    fields: [
      { path: 'firstname', label: 'First Name', placeholder: 'e.g. JUAN' },
      { path: 'middlename', label: 'Middle Name', placeholder: 'e.g. SANTOS' },
      { path: 'lastname', label: 'Last Name', placeholder: 'e.g. DELA CRUZ' },
      { path: 'salutation', label: 'Suffix (optional)', placeholder: 'e.g. JR., III' },
    ],
  },
  {
    title: 'Date of Birth',
    defaultOpen: true,
    fields: [
      { path: 'birthMonth', label: 'Month (1-12)', placeholder: 'e.g. 10' },
      { path: 'birthDay', label: 'Day (1-31)', placeholder: 'e.g. 27' },
      { path: 'birthYear', label: 'Year (YYYY)', placeholder: 'e.g. 1995' },
    ],
  },
  {
    title: 'Contact Info',
    defaultOpen: true,
    fields: [
      { path: 'mobileNumber', label: 'Mobile (10 digits, no leading 0)', placeholder: 'e.g. 9171234567' },
      { path: 'email', label: 'Email Address', type: 'email', placeholder: 'name@example.com' },
      { path: 'homeAreaCode', label: 'Home Area Code (optional)', placeholder: 'e.g. 100000000 for 02' },
      { path: 'telephone', label: 'Landline (optional)', placeholder: '' },
    ],
  },
  {
    title: 'Home Address',
    defaultOpen: false,
    fields: [
      { path: 'homeAddress.street', label: 'Unit / House No. and Street (max 30)', placeholder: 'e.g. 123 RIZAL ST' },
      { path: 'homeAddress.subdivision', label: 'Subdivision / Village (max 30)', placeholder: 'e.g. SAN LORENZO VILLAGE' },
      { path: 'homeAddress.country', label: 'Country', placeholder: 'e.g. Philippines' },
      { path: 'homeAddress.province', label: 'Province / State', placeholder: 'e.g. Metro Manila' },
      { path: 'homeAddress.city', label: 'City / Municipality', placeholder: 'e.g. Quezon City' },
      { path: 'homeAddress.barangay', label: 'Barangay', placeholder: 'e.g. Diliman' },
      { path: 'homeAddress.zipCode', label: 'Zip Code (auto-filled for PH)', placeholder: 'e.g. 1101' },
      {
        path: 'homeAddress.homeOwnership',
        label: 'Home Ownership (Installment Card only)',
        type: 'select',
        options: [
          { value: '', label: '— Skip / Not applicable —' },
          { value: '1', label: 'Owned' },
          { value: '2', label: 'Rented' },
          { value: '3', label: 'Used Free' },
          { value: '4', label: 'Living with Relatives' },
          { value: '5', label: 'Mortgaged' },
        ],
      },
      { path: 'homeAddress.lengthOfStayYears', label: 'Length of Stay (Years)', placeholder: 'e.g. 5' },
      { path: 'homeAddress.lengthOfStayMonths', label: 'Length of Stay (Months)', placeholder: 'e.g. 6' },
    ],
  },
  {
    title: 'Permanent / Alternate Address',
    defaultOpen: false,
    fields: [
      { path: 'alternateAddress.hasAlternateAddress', label: 'Have another home or address?', type: 'checkbox' },
      { path: 'alternateAddress.street', label: 'Alt Unit / House No. and Street (max 30)', placeholder: '' },
      { path: 'alternateAddress.subdivision', label: 'Alt Subdivision / Village (max 30)', placeholder: '' },
      { path: 'alternateAddress.country', label: 'Alt Country', placeholder: 'e.g. Philippines' },
      { path: 'alternateAddress.province', label: 'Alt Province / State', placeholder: 'e.g. Metro Manila' },
      { path: 'alternateAddress.city', label: 'Alt City / Municipality', placeholder: '' },
      { path: 'alternateAddress.barangay', label: 'Alt Barangay', placeholder: '' },
      { path: 'alternateAddress.zipCode', label: 'Alt Zip Code', placeholder: '' },
    ],
  },
  {
    title: 'Personal Details (Step 4)',
    defaultOpen: false,
    fields: [
      { path: 'personalDetails.countryOfBirth', label: 'Country of Birth', placeholder: 'e.g. PHILIPPINES' },
      { path: 'personalDetails.citizenship', label: 'Citizenship', placeholder: 'e.g. FILIPINO' },
      {
        path: 'personalDetails.gender',
        label: 'Gender',
        type: 'select',
        options: [
          { value: '1', label: 'Male' },
          { value: '2', label: 'Female' },
        ],
      },
      {
        path: 'personalDetails.civilStatus',
        label: 'Civil Status',
        type: 'select',
        options: [
          { value: '1', label: 'Single' },
          { value: '2', label: 'Married' },
          { value: '3', label: 'Separated' },
          { value: '4', label: 'Divorced' },
          { value: '5', label: 'Annulled' },
          { value: '6', label: 'Widow/er' },
        ],
      },
    ],
  },
  {
    title: 'ID Details (Steps 5 & 6)',
    defaultOpen: false,
    fields: [
      { path: 'idDetails.idType', label: 'ID Type', placeholder: 'e.g. Philippine Identification System or PhilID and ePhilID' },
      { path: 'idDetails.idNumber', label: 'ID Number (Step 6, max 30)', placeholder: 'e.g. 1234-5678-9012-3456' },
    ],
  },
];

function findFormDocument(predicate) {
  if (predicate(document)) return document;
  for (const frame of document.querySelectorAll('iframe')) {
    try {
      const doc = frame.contentDocument;
      if (doc && predicate(doc)) return doc;
    } catch {
      // Cross-origin iframe
    }
  }
  return null;
}

function isFieldVisible(doc, selector) {
  const el = doc.querySelector(selector);
  if (!el) return false;
  const view = doc.defaultView || window;
  const style = view.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  const row = el.closest('tr');
  if (row && view.getComputedStyle(row).display === 'none') return false;
  return !el.disabled;
}

async function waitForSelectOptions(doc, selector, timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const el = doc.querySelector(selector);
    if (el && el.options.length > 1) return true;
    await sleep(150);
  }
  return false;
}

function isOptionAlreadySelected(doc, selector, desired) {
  const el = doc.querySelector(selector);
  if (!el || !desired) return false;
  const selected = el.options[el.selectedIndex];
  if (!selected) return false;
  const norm = String(desired).trim().toUpperCase();
  return selected.value.trim().toUpperCase() === norm || selected.textContent.trim().toUpperCase() === norm;
}

async function fillAddressBlock(doc, addr, ids, { log, warn }) {
  let filled = 0;

  // Set Country first because changing Country clears Subdivision (#address1_line2)
  if (addr.country && !isOptionAlreadySelected(doc, ids.country, addr.country)) {
    if (setSelectValue(doc.querySelector(ids.country), addr.country, { onWarn: warn })) {
      filled++;
      await waitForAjax(5000);
    }
  }

  if (addr.street && setInputValue(doc.querySelector(ids.street), addr.street, { uppercase: true, dirty: true, onWarn: warn })) {
    filled++;
  }
  if (addr.subdivision) {
    if (isFieldVisible(doc, ids.subdivision)) {
      if (setInputValue(doc.querySelector(ids.subdivision), addr.subdivision, { uppercase: true, dirty: true, onWarn: warn })) filled++;
    } else if (ids.barangayOther && isFieldVisible(doc, ids.barangayOther)) {
      if (setInputValue(doc.querySelector(ids.barangayOther), addr.subdivision, { uppercase: true, dirty: true, onWarn: warn })) filled++;
    }
  }

  if (addr.province) {
    if (isFieldVisible(doc, ids.provinceSelect)) {
      if (!isOptionAlreadySelected(doc, ids.provinceSelect, addr.province)) {
        if (setSelectValue(doc.querySelector(ids.provinceSelect), addr.province, { onWarn: warn })) {
          filled++;
          await waitForAjax(5000);
        }
      } else {
        log?.(`Province already set to ${addr.province}`);
      }
    } else if (ids.provinceOther && isFieldVisible(doc, ids.provinceOther)) {
      if (setInputValue(doc.querySelector(ids.provinceOther), addr.province, { uppercase: true, dirty: true, onWarn: warn })) filled++;
    }
  }

  if (addr.city) {
    if (isFieldVisible(doc, ids.citySelect)) {
      if (setSelectValue(doc.querySelector(ids.citySelect), addr.city, { onWarn: warn })) {
        filled++;
        await waitForAjax(5000);
        await waitForSelectOptions(doc, ids.barangaySelect, 4000);
      }
    } else if (ids.cityOther && isFieldVisible(doc, ids.cityOther)) {
      if (setInputValue(doc.querySelector(ids.cityOther), addr.city, { uppercase: true, dirty: true, onWarn: warn })) filled++;
    }
  }

  if (addr.barangay) {
    if (isFieldVisible(doc, ids.barangaySelect)) {
      if (setSelectValue(doc.querySelector(ids.barangaySelect), addr.barangay, { onWarn: warn })) {
        filled++;
        await waitForAjax(3000);
      }
    } else if (ids.barangayOther && isFieldVisible(doc, ids.barangayOther)) {
      if (setInputValue(doc.querySelector(ids.barangayOther), addr.barangay, { uppercase: true, dirty: true, onWarn: warn })) filled++;
    }
  }

  if (addr.zipCode) {
    if (setInputValue(doc.querySelector(ids.zipCode), addr.zipCode, { skipReadOnly: true, dirty: true, onWarn: warn })) {
      filled++;
    }
  }

  return filled;
}

function fillStep1({ profile }, doc = document) {
  const formData = {
    firstname: profile.firstname,
    middlename: profile.middlename,
    lastname: profile.lastname,
    salutation: profile.salutation,
    infy_monthplaceholder: profile.birthMonth,
    infy_dayplaceholder: profile.birthDay,
    infy_cc_yearplaceholder_cp: profile.birthYear,
    infy_mobilenumberplaceholder_cp: profile.mobileNumber,
    emailaddress1: profile.email,
    infy_cc_homeareacode: profile.homeAreaCode,
    telephone1: profile.telephone,
  };

  let filled = 0;
  for (const [id, value] of Object.entries(formData)) {
    if (value === '' || value == null) continue;
    if (setInputValue(doc.getElementById(id), value, { dirty: true })) filled++;
  }

  if (profile.birthMonth && profile.birthDay && profile.birthYear) {
    const formattedDate = `${profile.birthMonth}/${profile.birthDay}/${profile.birthYear}`;
    setInputValue(doc.getElementById('infy_dob'), formattedDate);
    setInputValue(doc.getElementById('infy_dob_datepicker_description'), formattedDate, { dirty: true });
  }

  return {
    level: filled > 0 ? 'ok' : 'warn',
    message: filled > 0
      ? `Filled ${filled} fields. Review your details before proceeding.`
      : 'No fields filled — open Profile / JSON to enter your details first.',
  };
}

async function fillHomeAddress({ profile, log, warn }, doc = document) {
  let filled = 0;
  const home = profile.homeAddress || {};

  filled += await fillAddressBlock(
    doc,
    home,
    {
      street: '#address1_line1',
      subdivision: '#address1_line2',
      country: '#infy_homeaddresscountryid',
      provinceSelect: '#infy_homeaddressstateid',
      provinceOther: '#infy_homeaddressstateother',
      citySelect: '#city',
      cityOther: '#infy_homeaddresscityother',
      barangaySelect: '#drpvillage',
      barangayOther: '#infy_homeaddressbarangayother',
      zipCode: '#address1_postalcode',
    },
    { log, warn },
  );

  if (home.homeOwnership && isFieldVisible(doc, '#infy_cc_homeownershipntb')) {
    if (setSelectValue(doc.querySelector('#infy_cc_homeownershipntb'), home.homeOwnership, { onWarn: warn })) {
      filled++;
      if (typeof pageWindow.setIsDirty === 'function') pageWindow.setIsDirty('infy_cc_homeownershipntb');
    }
  }
  if (home.lengthOfStayYears !== '' && home.lengthOfStayYears != null) {
    if (setInputValue(doc.querySelector('#infy_cc_lengthofstayyears'), home.lengthOfStayYears, { dirty: true })) filled++;
  }
  if (home.lengthOfStayMonths !== '' && home.lengthOfStayMonths != null) {
    if (setInputValue(doc.querySelector('#infy_cc_lengthofstaymonths'), home.lengthOfStayMonths, { dirty: true })) filled++;
  }

  const alt = profile.alternateAddress || {};
  const hasAlt = Boolean(alt.hasAlternateAddress);
  // Note: page JS swaps IDs of the two radios, so match by value ("0" = Yes, "1" = No)
  const radioSelector = `input[name$="infy_sameashomeaddresscode"][value="${hasAlt ? '0' : '1'}"]`;
  const radioEl = doc.querySelector(radioSelector);
  if (radioEl && !radioEl.checked) {
    radioEl.click();
    await sleep(600);
  }

  if (hasAlt) {
    filled += await fillAddressBlock(
      doc,
      alt,
      {
        street: '#infy_permaddressline1',
        subdivision: '#infy_cc_permaddressline2',
        country: '#infy_permaddresscountryid',
        provinceSelect: '#infy_permaddressstateid',
        provinceOther: '#infy_permaddressstateother',
        citySelect: '#city2',
        cityOther: '#infy_permaddresscityother',
        barangaySelect: '#drpvillage2',
        barangayOther: '#infy_permaddressbarangayother',
        zipCode: '#infy_permpostalcode',
      },
      { log, warn },
    );
  }

  return {
    level: filled > 0 ? 'ok' : 'warn',
    message: filled > 0
      ? `Filled ${filled} home address fields. Verify Zip Code and details before clicking Next.`
      : 'No fields filled — open Profile / JSON to enter your Home Address first.',
  };
}

async function fillPersonalDetails({ profile, warn }, doc = document) {
  let filled = 0;
  const details = profile.personalDetails || {};

  if (details.countryOfBirth) {
    if (setSelectValue(doc.querySelector('#infy_contactcountryofbirth'), details.countryOfBirth, { onWarn: warn })) {
      filled++;
      if (typeof pageWindow.setIsDirty === 'function') pageWindow.setIsDirty('infy_contactcountryofbirth');
    }
  }

  if (details.citizenship) {
    if (setSelectValue(doc.querySelector('#infy_contactcitizenship'), details.citizenship, { onWarn: warn })) {
      filled++;
      if (typeof pageWindow.setIsDirty === 'function') pageWindow.setIsDirty('infy_contactcitizenship');
    }
  }

  if (details.gender) {
    const val = String(details.gender).trim().toLowerCase();
    const radioVal = val === 'm' || val === 'male' || val === '1' ? '1' : val === 'f' || val === 'female' || val === '2' ? '2' : '';
    if (radioVal) {
      const radioEl = doc.querySelector(`input[name$="infy_gendercode"][value="${radioVal}"]`);
      if (radioEl) {
        if (!radioEl.checked) radioEl.click();
        filled++;
      }
    }
  }

  if (details.civilStatus) {
    if (setSelectValue(doc.querySelector('#infy_civilstatuscode'), details.civilStatus, { onWarn: warn })) {
      filled++;
      if (typeof pageWindow.setIsDirty === 'function') pageWindow.setIsDirty('infy_civilstatuscode');
    }
  }

  return {
    level: filled > 0 ? 'ok' : 'warn',
    message: filled > 0
      ? `Filled ${filled} personal detail fields. Review before clicking Next.`
      : 'No fields filled — open Profile / JSON to enter your Personal Details first.',
  };
}

async function fillIdType({ profile, warn }, doc = document) {
  let filled = 0;
  const idDetails = profile.idDetails || {};

  if (idDetails.idType) {
    await waitForSelectOptions(doc, '#infy_cc_idtype', 4000);
    if (setSelectValue(doc.querySelector('#infy_cc_idtype'), idDetails.idType, { onWarn: warn })) {
      filled++;
      if (typeof pageWindow.setIsDirty === 'function') pageWindow.setIsDirty('infy_cc_idtype');
    }
  }

  return {
    level: filled > 0 ? 'ok' : 'warn',
    message: filled > 0
      ? 'Selected ID Type. Review before clicking Next.'
      : 'No ID Type set — open Profile / JSON to enter your ID Type.',
  };
}

async function fillIdDocuments({ profile, warn }, doc = document) {
  let filled = 0;
  const idDetails = profile.idDetails || {};

  if (idDetails.idType) {
    await waitForSelectOptions(doc, '#infy_cc_idtype', 4000);
    if (setSelectValue(doc.querySelector('#infy_cc_idtype'), idDetails.idType, { onWarn: warn })) {
      filled++;
      if (typeof pageWindow.setIsDirty === 'function') pageWindow.setIsDirty('infy_cc_idtype');
    }
  }

  if (idDetails.idNumber) {
    if (setInputValue(doc.querySelector('#infy_ocr_idnumber'), idDetails.idNumber, { dirty: true, onWarn: warn })) {
      filled++;
    }
  }

  return {
    level: filled > 0 ? 'ok' : 'warn',
    message: filled > 0
      ? `Filled ${filled} ID fields. Upload your ID and selfie photos manually before clicking Next.`
      : 'No ID details set — open Profile / JSON to enter your ID Type and ID Number.',
  };
}

function detectStep() {
  const step1Doc = findFormDocument((d) => d.getElementById('firstname') && d.getElementById('emailaddress1'));
  if (step1Doc) {
    return {
      id: 'bdo_step1',
      label: 'Applicant Info',
      buttonLabel: 'Fill Applicant Info',
      fill: (ctx) => fillStep1(ctx, step1Doc),
    };
  }
  const homeDoc = findFormDocument((d) => d.getElementById('address1_line1') && d.getElementById('infy_homeaddresscountryid'));
  if (homeDoc) {
    return {
      id: 'bdo_home_address',
      label: 'Home Address (3 of 6)',
      buttonLabel: 'Fill Home Address',
      fill: (ctx) => fillHomeAddress(ctx, homeDoc),
    };
  }
  const personalDoc = findFormDocument((d) => d.getElementById('infy_contactcountryofbirth') && d.getElementById('infy_civilstatuscode'));
  if (personalDoc) {
    return {
      id: 'bdo_personal_details',
      label: 'Personal Details (4 of 6)',
      buttonLabel: 'Fill Personal Details',
      fill: (ctx) => fillPersonalDetails(ctx, personalDoc),
    };
  }
  const idDocsDoc = findFormDocument((d) => d.getElementById('infy_primaryidfront') && d.getElementById('infy_ocr_idnumber'));
  if (idDocsDoc) {
    return {
      id: 'bdo_id_documents',
      label: 'ID Documents (6 of 6)',
      buttonLabel: 'Fill ID Details',
      fill: (ctx) => fillIdDocuments(ctx, idDocsDoc),
    };
  }
  const idTypeDoc = findFormDocument((d) => d.getElementById('infy_cc_idtype') && !d.getElementById('infy_primaryidfront'));
  if (idTypeDoc) {
    return {
      id: 'bdo_id_type',
      label: 'ID Type (5 of 6)',
      buttonLabel: 'Fill ID Type',
      fill: (ctx) => fillIdType(ctx, idTypeDoc),
    };
  }
  return null;
}

createFormFillerWidget({
  id: 'bdo-cc',
  title: 'BDO CC Filler',
  storageKey: 'ff_profile_bdo_cc',
  defaults: DEFAULTS,
  schema: SCHEMA,
  detectStep,
  exportFilename: 'bdo-cc-profile.json',
});
