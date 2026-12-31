import { pageWindow, setCheckbox, setInputValue, setSelectValue, sleep, waitForAjax } from '../core/dom.js';
import { createFormFillerWidget } from '../core/widget.js';

const DEFAULTS = {
  site: {
    defaultSiteId: '6',
    targetSiteIds: '490,13,704,488,4,6,5,9,7,423',
    checkDelayMs: '1500',
  },
  personal: {
    agreeWarning: true,
    phoneNumber: '',
    mobileNumber: '',
    email: '',
    lastName: '',
    firstName: '',
    middleName: '',
    birthMonth: '',
    birthDay: '',
    birthYear: '',
    gender: 'M',
    civilStatus: 'S',
    birthLegitimacy: 'L',
    birthCountry: 'PHL',
    pobProvince: '',
    pobMunicipality: '',
    companionName: '',
    companionRelationship: '',
    companionContact: '',
  },
  family: {
    fatherLastName: '',
    fatherFirstName: '',
    fatherMiddleName: '',
    fatherCitizenship: 'PHL',
    motherMaidenLastName: '',
    motherFirstName: '',
    motherMaidenMiddleName: '',
    motherCitizenship: 'PHL',
    spouseLastName: '',
    spouseFirstName: '',
    spouseMiddleName: '',
    spouseCitizenship: 'PHL',
  },
  application: {
    applicationType: 'N',
    oldPassportNumber: '',
    oldPassportIssueMonth: '',
    oldPassportIssueDay: '',
    oldPassportIssueYear: '',
    oldPassportPlaceIssued: '',
    citizenshipBasis: 'B',
    citizenshipRemarks: '',
    hasForeignPassport: false,
    foreignCountry: '',
    emergencyContactPerson: '',
    emergencyContactNumber: '',
  },
  contact: {
    completeAddress: '',
    city: '',
    province: '',
    occupation: '',
    officeNumber: '',
    officeAddress: '',
  },
};

const SCHEMA = [
  {
    title: 'Site & Schedule Finder',
    fields: [
      { path: 'site.defaultSiteId', label: 'Default Site ID', placeholder: 'e.g. 6 (NCR East)' },
      { path: 'site.targetSiteIds', label: 'Site IDs to Scan (comma-separated)', placeholder: '490,13,704,4,6,5' },
      { path: 'site.checkDelayMs', label: 'Delay Between Sites (ms)', type: 'number', placeholder: '1500' },
    ],
  },
  {
    title: 'Personal Information',
    defaultOpen: true,
    fields: [
      { path: 'personal.firstName', label: 'First Name (+ suffix)', placeholder: 'e.g. JUAN' },
      { path: 'personal.middleName', label: 'Middle Name', placeholder: 'e.g. SANTOS' },
      { path: 'personal.lastName', label: 'Last Name', placeholder: 'e.g. DELA CRUZ' },
      { path: 'personal.mobileNumber', label: 'Mobile (country code, no +)', placeholder: 'e.g. 639171234567' },
      { path: 'personal.phoneNumber', label: 'Phone / Alt Mobile (optional)', placeholder: 'e.g. 63281234567' },
      { path: 'personal.email', label: 'Email (Gmail/Yahoo recommended)', type: 'email', placeholder: 'name@gmail.com' },
      { path: 'personal.birthMonth', label: 'Birth Month (1-12)', placeholder: 'e.g. 10' },
      { path: 'personal.birthDay', label: 'Birth Day (1-31)', placeholder: 'e.g. 27' },
      { path: 'personal.birthYear', label: 'Birth Year (YYYY)', placeholder: 'e.g. 1995' },
      {
        path: 'personal.gender',
        label: 'Gender',
        type: 'select',
        options: [
          { value: 'M', label: 'Male' },
          { value: 'F', label: 'Female' },
        ],
      },
      {
        path: 'personal.civilStatus',
        label: 'Civil Status',
        type: 'select',
        options: [
          { value: 'S', label: 'Single' },
          { value: 'M', label: 'Married' },
          { value: 'W', label: 'Widowed' },
          { value: 'P', label: 'Separated' },
          { value: 'A', label: 'Annulled' },
        ],
      },
      {
        path: 'personal.birthLegitimacy',
        label: 'Birth Legitimacy',
        type: 'select',
        options: [
          { value: 'L', label: 'Legitimate' },
          { value: 'I', label: 'Illegitimate' },
        ],
      },
      { path: 'personal.birthCountry', label: 'Birth Country (3-letter code)', placeholder: 'PHL' },
      { path: 'personal.pobProvince', label: 'Place of Birth Province', placeholder: 'e.g. LAGUNA' },
      { path: 'personal.pobMunicipality', label: 'Place of Birth City/Municipality', placeholder: 'e.g. CALAMBA' },
      { path: 'personal.companionName', label: 'Companion Name (minors)', placeholder: '' },
      { path: 'personal.companionRelationship', label: 'Companion Relationship', placeholder: '' },
      { path: 'personal.companionContact', label: 'Companion Contact', placeholder: '' },
      { path: 'personal.agreeWarning', label: 'Check "I agree" notice automatically', type: 'checkbox' },
    ],
  },
  {
    title: 'Family Information',
    fields: [
      { path: 'family.fatherLastName', label: "Father's Last Name" },
      { path: 'family.fatherFirstName', label: "Father's First Name" },
      { path: 'family.fatherMiddleName', label: "Father's Middle Name" },
      { path: 'family.fatherCitizenship', label: "Father's Citizenship", placeholder: 'PHL' },
      { path: 'family.motherMaidenLastName', label: "Mother's Maiden Last Name" },
      { path: 'family.motherFirstName', label: "Mother's First Name" },
      { path: 'family.motherMaidenMiddleName', label: "Mother's Maiden Middle Name" },
      { path: 'family.motherCitizenship', label: "Mother's Citizenship", placeholder: 'PHL' },
      { path: 'family.spouseLastName', label: "Spouse's Last Name (if married)" },
      { path: 'family.spouseFirstName', label: "Spouse's First Name" },
      { path: 'family.spouseMiddleName', label: "Spouse's Middle Name" },
      { path: 'family.spouseCitizenship', label: "Spouse's Citizenship", placeholder: 'PHL' },
    ],
  },
  {
    title: 'Application Information',
    fields: [
      {
        path: 'application.applicationType',
        label: 'Application Type',
        type: 'select',
        options: [
          { value: 'N', label: 'New' },
          { value: 'R', label: 'Renewal' },
          { value: 'L', label: 'Lost' },
        ],
      },
      { path: 'application.oldPassportNumber', label: 'Old Passport No. (Renewal/Lost)' },
      { path: 'application.oldPassportIssueMonth', label: 'Issue Month (1-12)' },
      { path: 'application.oldPassportIssueDay', label: 'Issue Day (1-31)' },
      { path: 'application.oldPassportIssueYear', label: 'Issue Year (YYYY)' },
      { path: 'application.oldPassportPlaceIssued', label: 'Place Issued', placeholder: 'e.g. DFA MANILA' },
      {
        path: 'application.citizenshipBasis',
        label: 'Basis of Citizenship',
        type: 'select',
        options: [
          { value: 'B', label: 'Birth' },
          { value: 'E', label: 'Election' },
          { value: 'N', label: 'Naturalization' },
          { value: 'R', label: 'R.A. 9225' },
          { value: 'O', label: 'Others' },
        ],
      },
      { path: 'application.citizenshipRemarks', label: 'Citizenship Remarks (if Others)' },
      { path: 'application.hasForeignPassport', label: 'Has Foreign Passport', type: 'checkbox' },
      { path: 'application.foreignCountry', label: 'Foreign Country Code', placeholder: 'e.g. USA' },
      { path: 'application.emergencyContactPerson', label: 'Emergency Contact Name' },
      { path: 'application.emergencyContactNumber', label: 'Emergency Contact No. (no +)', placeholder: 'e.g. 639171234567' },
    ],
  },
  {
    title: 'Contact Information',
    fields: [
      { path: 'contact.completeAddress', label: 'Complete Address (max 100 chars)' },
      { path: 'contact.city', label: 'City (letters/spaces only)' },
      { path: 'contact.province', label: 'Province (no comma)' },
      { path: 'contact.occupation', label: 'Occupation (max 150 chars)' },
      { path: 'contact.officeNumber', label: 'Office Number (optional, no +)', placeholder: 'e.g. 63281234567' },
      { path: 'contact.officeAddress', label: 'Office Address (optional, max 100 chars)' },
    ],
  },
];

async function fillSite({ profile }) {
  const select = document.getElementById('SiteID');
  if (!select) return { level: 'warn', message: 'Site dropdown not found.' };
  setSelectValue(select, profile.site.defaultSiteId);
  await sleep(300);
  const visibleBox = Array.from(document.querySelectorAll('.notif-checkbox')).find(
    (cb) => cb.offsetParent !== null
  );
  if (visibleBox) setCheckbox(visibleBox, true, { jquery: true });
  return { level: 'ok', message: 'Site selected and notice checked. Click Next when ready.' };
}

async function checkSchedules({ profile, setStatus }) {
  const select = document.getElementById('SiteID');
  const nextDateEl = document.getElementById('next-available-date');
  if (!select || !nextDateEl) {
    return { level: 'warn', message: 'Open the Site Location step to scan schedules.' };
  }

  const targetIds = String(profile.site.targetSiteIds || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const delayMs = Math.max(500, parseInt(profile.site.checkDelayMs, 10) || 1500);

  const options = Array.from(select.options).filter(
    (opt) => targetIds.length === 0 || targetIds.includes(opt.value)
  );

  const waitForUpdate = (timeout = 8000) =>
    new Promise((resolve) => {
      const start = Date.now();
      const timer = setInterval(() => {
        const text = nextDateEl.textContent.trim();
        const ajaxDone = !pageWindow.jQuery || pageWindow.jQuery.active === 0;
        if ((text !== 'Checking...' && ajaxDone) || Date.now() - start > timeout) {
          clearInterval(timer);
          resolve(text);
        }
      }, 200);
    });

  const results = [];
  for (let i = 0; i < options.length; i++) {
    const opt = options[i];
    setStatus(`Checking (${i + 1}/${options.length}): ${opt.text}...`);
    nextDateEl.textContent = 'Checking...';
    select.value = opt.value;
    select.dispatchEvent(new Event('change'));
    if (pageWindow.jQuery) pageWindow.jQuery(select).trigger('change');

    const earliestDate = await waitForUpdate();
    const isAvailable =
      earliestDate &&
      earliestDate !== 'Checking...' &&
      !earliestDate.toLowerCase().includes('no available');
    if (isAvailable) {
      results.push({ SiteID: opt.value, Site: opt.text, EarliestDate: earliestDate });
    }
    await sleep(delayMs);
  }

  console.table(results);
  if (results.length === 0) {
    return { level: 'warn', message: `Checked ${options.length} sites — none currently available.` };
  }
  const summary = results.map((r) => `${r.Site}: ${r.EarliestDate}`).join(' | ');
  return { level: 'ok', message: `Available (${results.length}): ${summary}` };
}

async function fillPersonal({ profile }) {
  const c = profile.personal;
  const warnings = [];
  const onWarn = (msg) => warnings.push(msg);

  setInputValue('#PhoneNumber', c.phoneNumber, { blur: true });
  setInputValue('#MobileNumber', c.mobileNumber, { blur: true });
  setInputValue('#EmailAddress', c.email, { blur: true });
  setInputValue('#ConfirmEmailAddress', c.email, { blur: true });

  setInputValue('#LastName', c.lastName, { blur: true });
  setInputValue('#FirstName', c.firstName, { blur: true });
  setInputValue('#MiddleName', c.middleName, { blur: true });

  if (c.birthMonth) setSelectValue('#Birthday_Month', String(parseInt(c.birthMonth, 10)), { onWarn });
  if (c.birthDay) setSelectValue('#Birthday_Day', String(parseInt(c.birthDay, 10)), { onWarn });
  if (c.birthYear) setSelectValue('#Birthday_Year', c.birthYear, { onWarn });

  const genderRadio = document.querySelector(`input[name="Gender"][value="${c.gender}"]`);
  if (genderRadio) setCheckbox(genderRadio, true);

  setSelectValue('#CivilStatus', c.civilStatus, { onWarn });
  setSelectValue('#BirthRight', c.birthLegitimacy, { onWarn });
  setSelectValue('#BirthCountry', c.birthCountry, { onWarn });

  if (c.birthCountry === 'PHL' && c.pobProvince && setSelectValue('#POBProvince', c.pobProvince, { onWarn })) {
    await waitForAjax();
    if (c.pobMunicipality) setSelectValue('#POBMunicipality', c.pobMunicipality, { onWarn });
  }

  const companion = document.getElementById('Companion');
  if (companion && !companion.classList.contains('hidden')) {
    setInputValue('#CompanionName', c.companionName, { blur: true });
    setInputValue('#CompanionRelationship', c.companionRelationship, { blur: true });
    setInputValue('#CompanionContact', c.companionContact, { blur: true });
  }

  if (c.agreeWarning) setCheckbox('#renewal-notif-checkbox', true, { jquery: true });

  return {
    level: warnings.length ? 'warn' : 'ok',
    message: warnings.length
      ? `Personal info filled with warnings: ${warnings.join('; ')}`
      : 'Personal Information filled. Review name & DOB before clicking Next.',
  };
}

function fillFamily({ profile }) {
  const f = profile.family;
  const warnings = [];
  const onWarn = (msg) => warnings.push(msg);

  setInputValue('#FatherLastName', f.fatherLastName, { blur: true });
  setInputValue('#FatherFirstName', f.fatherFirstName, { blur: true });
  setInputValue('#FatherMiddleName', f.fatherMiddleName, { blur: true });
  setSelectValue('#FatherCitizenship', f.fatherCitizenship, { onWarn });

  setInputValue('#MotherLastName', f.motherMaidenLastName, { blur: true });
  setInputValue('#MotherFirstName', f.motherFirstName, { blur: true });
  setInputValue('#MotherMiddleName', f.motherMaidenMiddleName, { blur: true });
  setSelectValue('#MotherCitizenship', f.motherCitizenship, { onWarn });

  const spouseFieldset = document.querySelector('#SpouseLastName')?.closest('fieldset');
  if (spouseFieldset && !spouseFieldset.classList.contains('hidden')) {
    setInputValue('#SpouseLastName', f.spouseLastName, { blur: true });
    setInputValue('#SpouseFirstName', f.spouseFirstName, { blur: true });
    setInputValue('#SpouseMiddleName', f.spouseMiddleName, { blur: true });
    setSelectValue('#SpouseCitizenship', f.spouseCitizenship, { onWarn });
  }

  return {
    level: warnings.length ? 'warn' : 'ok',
    message: warnings.length
      ? `Family info filled with warnings: ${warnings.join('; ')}`
      : 'Family Information filled. Double-check spellings before clicking Next.',
  };
}

function fillApplication({ profile }) {
  const a = profile.application;
  const warnings = [];
  const onWarn = (msg) => warnings.push(msg);

  setSelectValue('#ApplicationType', a.applicationType, { onWarn });
  if (a.applicationType === 'R' || a.applicationType === 'L') {
    setInputValue('#PassportNumber', a.oldPassportNumber, { blur: true });
    if (a.oldPassportIssueMonth) setSelectValue('#DateIssued_Month', String(parseInt(a.oldPassportIssueMonth, 10)), { onWarn });
    if (a.oldPassportIssueDay) setSelectValue('#DateIssued_Day', String(parseInt(a.oldPassportIssueDay, 10)), { onWarn });
    setSelectValue('#DateIssued_Year', a.oldPassportIssueYear, { onWarn });
    setInputValue('#PlaceIssued', a.oldPassportPlaceIssued, { blur: true });
  }

  setSelectValue('#Citizenship', a.citizenshipBasis, { onWarn });
  if (a.citizenshipBasis === 'O') {
    setInputValue('#CitizenshipRemarks', a.citizenshipRemarks, { blur: true });
  }

  const foreignRadio = document.querySelector(
    `input[name="HasForeignPassport"][value="${a.hasForeignPassport ? 'True' : 'False'}"]`
  );
  if (foreignRadio) setCheckbox(foreignRadio, true, { jquery: true });
  if (a.hasForeignPassport) setSelectValue('#ForeignCountry', a.foreignCountry, { onWarn });

  // Intentionally leave #EmergencyContactRelation blank (hidden bot honeypot).
  setInputValue('#EmergencyContactPerson', a.emergencyContactPerson, { blur: true });
  setInputValue('#EmergencyContactNumber', a.emergencyContactNumber, { blur: true });

  return {
    level: warnings.length ? 'warn' : 'ok',
    message: warnings.length
      ? `Application info filled with warnings: ${warnings.join('; ')}`
      : 'Application Information filled. Wait a couple seconds, then click Next.',
  };
}

function fillContact({ profile }) {
  const c = profile.contact;
  const warnings = [];
  const onWarn = (msg) => warnings.push(msg);

  setInputValue('#CompleteAddress', c.completeAddress, { singleLine: true, blur: true, onWarn });
  setInputValue('#City', c.city, { singleLine: true, lettersOnly: true, blur: true, onWarn });
  setInputValue('#Province', c.province, { singleLine: true, lettersOnly: true, blur: true, onWarn });
  setInputValue('#Occupation', c.occupation, { singleLine: true, blur: true, onWarn });
  setInputValue('#OfficeNumber', c.officeNumber, { singleLine: true, blur: true, onWarn });
  setInputValue('#OfficeAddress', c.officeAddress, { singleLine: true, blur: true, onWarn });

  return {
    level: warnings.length ? 'warn' : 'ok',
    message: warnings.length
      ? `Contact info filled with warnings: ${warnings.join('; ')}`
      : 'Contact Information filled. Wait 2–3 seconds, then click Next.',
  };
}

const STEP_MAP = {
  site: { id: 'site', label: 'Site Select', buttonLabel: 'Select Site & Agree', fill: fillSite },
  personal: { id: 'personal', label: 'Personal Info', fill: fillPersonal },
  family: { id: 'family', label: 'Family Info', fill: fillFamily },
  application: { id: 'application', label: 'Application Info', fill: fillApplication },
  contact: { id: 'contact', label: 'Contact Info', fill: fillContact },
};

function detectStep() {
  const val = document.getElementById('CurrentStep')?.value;
  return STEP_MAP[val] || null;
}

createFormFillerWidget({
  id: 'dfa-passport',
  title: 'DFA Passport Filler',
  storageKey: 'ff_profile_dfa_passport',
  defaults: DEFAULTS,
  schema: SCHEMA,
  detectStep,
  extraActions: [
    {
      label: 'Check Schedules',
      visibleWhen: (step) => step?.id === 'site',
      run: checkSchedules,
    },
  ],
  exportFilename: 'dfa-passport-profile.json',
});
