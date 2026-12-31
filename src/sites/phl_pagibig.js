import {
  pageWindow,
  runAndWaitForUpdatePanel,
  selectRadComboBoxItem,
  setCheckbox,
  setInputByName,
  setInputValue,
  setSelectValue,
  sleep,
  uploadFileToDropZone,
  waitForRadComboOptions,
  waitForVisible,
} from '../core/dom.js';
import { verifyRequiredFiles } from '../core/folder.js';
import { createFormFillerWidget } from '../core/widget.js';

const DEFAULTS = {
  member: {
    mid: '',
    lastName: '',
    firstName: '',
    middleName: '',
    dateOfBirth: '',
    email: '',
    mobileNo10: '',
    mobilePrefix: '',
    mobileNo7: '',
    countryCode: '+63',
    areaCode: '',
    landline: '',
  },
  registration: {
    tempPassword: '',
    newPassword: '',
    mothersMaidenName: '',
    pobRegion: '',
    pobProvince: '',
    pobCity: '',
    q1Text: 'In what town or city did your mother and father meet?',
    q1Answer: '',
    q2Text: 'What was the house number and street name you lived in as a child?',
    q2Answer: '',
    q3Text: 'What primary school did you attend?',
    q3Answer: '',
    id1Type: 'Philippine Identification (PhilID) Card',
    id1File: '',
    id2Type: 'National Bureau of Investigation (NBI) Clearance',
    id2File: '',
    selfieFile: '',
    checkPrivacy: true,
  },
  mp2Registration: {
    classification: 'ACTIVE',
    modeOfPayment: 'COLLECTING_PARTNERS',
    monthlySavings: '500.00',
    sourceOfFunds: 'EMPLOYMENT_INCOME',
    validIdFile: '',
    selfieWithIdFile: '',
    proofOfIncomeFile: '',
    autoContinueClass: true,
    autoProceed: false,
  },
  mp2Payment: {
    membershipCategory: '1',
    paymentMethod: 'EW',
    mp2AccountNo: '',
    amount: '500.00',
    monthStart: '1',
    yearStart: String(new Date().getFullYear()),
    duration: '1',
    autoClickVerify: true,
    autoClickNext: false,
    addressLine1: '',
    addressLine2: '',
    cityMunicipality: '',
    zipCode: '',
    country: 'PH',
    agreeTerms: true,
  },
};

const SCHEMA = [
  {
    title: 'Member Profile',
    defaultOpen: true,
    fields: [
      { path: 'member.mid', label: 'Pag-IBIG MID (12 digits)' },
      { path: 'member.firstName', label: 'First Name' },
      { path: 'member.middleName', label: 'Middle Name' },
      { path: 'member.lastName', label: 'Last Name' },
      { path: 'member.dateOfBirth', label: 'Date of Birth', type: 'date' },
      { path: 'member.email', label: 'Email Address', type: 'email' },
      { path: 'member.countryCode', label: 'Country Code', placeholder: '+63' },
      { path: 'member.mobileNo10', label: 'Mobile (10 digits, e.g. 9171234567)' },
      { path: 'member.mobilePrefix', label: 'Mobile Prefix (payment, e.g. 917)' },
      { path: 'member.mobileNo7', label: 'Mobile Last 7 Digits (payment)' },
      { path: 'member.areaCode', label: 'Area Code (optional)' },
      { path: 'member.landline', label: 'Landline (optional)' },
    ],
  },
  {
    title: 'Account Registration & Files',
    fields: [
      { path: 'registration.mothersMaidenName', label: "Mother's Maiden Name (L F M)" },
      { path: 'registration.pobRegion', label: 'POB Region (exact dropdown text)' },
      { path: 'registration.pobProvince', label: 'POB Province (exact dropdown text)' },
      { path: 'registration.pobCity', label: 'POB City/Municipality (exact text)' },
      { path: 'registration.q1Text', label: 'Security Question 1' },
      { path: 'registration.q1Answer', label: 'Security Answer 1' },
      { path: 'registration.q2Text', label: 'Security Question 2' },
      { path: 'registration.q2Answer', label: 'Security Answer 2' },
      { path: 'registration.q3Text', label: 'Security Question 3' },
      { path: 'registration.q3Answer', label: 'Security Answer 3' },
      { path: 'registration.id1Type', label: 'ID 1 Type' },
      { path: 'registration.id1File', label: 'ID 1 Filename', isFileName: true, placeholder: 'e.g. phil_id.jpg' },
      { path: 'registration.id2Type', label: 'ID 2 Type' },
      { path: 'registration.id2File', label: 'ID 2 Filename', isFileName: true, placeholder: 'e.g. nbi_clearance.jpg' },
      { path: 'registration.selfieFile', label: 'Selfie Filename', isFileName: true, placeholder: 'e.g. selfie.png' },
      { path: 'registration.checkPrivacy', label: 'Check privacy agreement', type: 'checkbox' },
      { path: 'registration.tempPassword', label: 'First-Time Login Temp Password', type: 'password' },
      { path: 'registration.newPassword', label: 'First-Time Login New Password', type: 'password' },
    ],
  },
  {
    title: 'MP2 Registration & Files',
    fields: [
      {
        path: 'mp2Registration.classification',
        label: 'Membership Classification',
        type: 'select',
        options: ['ACTIVE', 'PENSIONER', 'FORMER_NATURAL', 'OTHERS'],
      },
      {
        path: 'mp2Registration.modeOfPayment',
        label: 'Mode of Payment',
        type: 'select',
        options: ['COLLECTING_PARTNERS', 'OTC', 'SALARY_DEDUCTION'],
      },
      { path: 'mp2Registration.monthlySavings', label: 'Monthly Savings (min 500.00)' },
      {
        path: 'mp2Registration.sourceOfFunds',
        label: 'Source of Funds',
        type: 'select',
        options: [
          'EMPLOYMENT_INCOME', 'SAVINGS', 'PROPERTY_SALE', 'INVESTMENTS',
          'LOAN', 'COMPANY_SALE', 'COMPANY_DIVIDENDS', 'GIFT',
          'INSURANCE_POLICY', 'OTHER',
        ],
      },
      { path: 'mp2Registration.validIdFile', label: 'Valid ID Filename', isFileName: true, placeholder: 'e.g. phil_id.jpg' },
      { path: 'mp2Registration.selfieWithIdFile', label: 'Selfie with ID Filename', isFileName: true, placeholder: 'e.g. selfie_id.jpg' },
      { path: 'mp2Registration.proofOfIncomeFile', label: 'Proof of Income Filename', isFileName: true, placeholder: 'e.g. coe_payslip.pdf' },
      { path: 'mp2Registration.autoContinueClass', label: 'Auto-click Continue on modal', type: 'checkbox' },
      { path: 'mp2Registration.autoProceed', label: 'Auto-click Proceed', type: 'checkbox' },
    ],
  },
  {
    title: 'MP2 Payment',
    fields: [
      { path: 'mp2Payment.mp2AccountNo', label: 'MP2 Account No. (12 digits)' },
      {
        path: 'mp2Payment.membershipCategory',
        label: 'Membership Category',
        type: 'select',
        options: [
          { value: '1', label: 'Local' },
          { value: '2', label: 'Overseas' },
        ],
      },
      {
        path: 'mp2Payment.paymentMethod',
        label: 'Payment Method',
        type: 'select',
        options: [
          { value: 'EW', label: 'Maya / GCash (EW)' },
          { value: 'CC', label: 'Credit / Debit Card (CC)' },
        ],
      },
      { path: 'mp2Payment.amount', label: 'Amount (min 500.00)' },
      { path: 'mp2Payment.monthStart', label: 'Month Start (1-12)' },
      { path: 'mp2Payment.yearStart', label: 'Year Start (YYYY)' },
      { path: 'mp2Payment.duration', label: 'Duration (1-36 months)' },
      { path: 'mp2Payment.addressLine1', label: 'Billing Address Line 1' },
      { path: 'mp2Payment.addressLine2', label: 'Billing Address Line 2' },
      { path: 'mp2Payment.cityMunicipality', label: 'City / Municipality' },
      { path: 'mp2Payment.zipCode', label: 'ZIP Code' },
      { path: 'mp2Payment.country', label: 'Country Code', placeholder: 'PH' },
      { path: 'mp2Payment.agreeTerms', label: 'Agree to Terms', type: 'checkbox' },
      { path: 'mp2Payment.autoClickVerify', label: 'Auto-click Verify', type: 'checkbox' },
      { path: 'mp2Payment.autoClickNext', label: 'Auto-click Next', type: 'checkbox' },
    ],
  },
];

const CLASSIFICATION_MAP = {
  ACTIVE: { id: 'ContentPlaceHolder1_rbtnActive', value: 'rbtnActive' },
  PENSIONER: { id: 'ContentPlaceHolder1_rbtnPensioner', value: 'rbtnPensioner' },
  FORMER_NATURAL: { id: 'ContentPlaceHolder1_rbtnFormerNatural', value: 'rbtnFormerNatural' },
  OTHERS: { id: 'ContentPlaceHolder1_rbtnOthers', value: 'rbtnOthers' },
};

const MOP_MAP = {
  SALARY_DEDUCTION: 'MOP01',
  OTC: 'MOP02',
  COLLECTING_PARTNERS: 'MOP03',
};

const FUND_MAP = {
  EMPLOYMENT_INCOME: 'S01',
  SAVINGS: 'S02',
  PROPERTY_SALE: 'S03',
  INVESTMENTS: 'S04',
  LOAN: 'S05',
  COMPANY_SALE: 'S06',
  COMPANY_DIVIDENDS: 'S07',
  GIFT: 'S08',
  INSURANCE_POLICY: 'S09',
  OTHER: 'S10',
};

function getRequiredFiles(profile, step) {
  if (!step) return [];
  if (step.id === 'online_account') {
    return [
      { key: 'id1', label: 'ID 1', fileName: profile.registration.id1File },
      { key: 'id2', label: 'ID 2', fileName: profile.registration.id2File },
      { key: 'selfie', label: 'Selfie', fileName: profile.registration.selfieFile },
    ];
  }
  if (step.id === 'mp2_proof_of_identity') {
    return [
      { key: 'validId', label: 'Valid ID', fileName: profile.mp2Registration.validIdFile },
      { key: 'selfieWithId', label: 'Selfie w/ ID', fileName: profile.mp2Registration.selfieWithIdFile },
      { key: 'proofOfIncome', label: 'Proof of Income', fileName: profile.mp2Registration.proofOfIncomeFile },
    ];
  }
  return [];
}

function fillInitAccount({ profile }) {
  const m = profile.member;
  setInputByName('ctl00$ContentPlaceHolder1$txtMid', m.mid);
  setInputByName('ctl00$ContentPlaceHolder1$txtLastName', m.lastName);
  setInputByName('ctl00$ContentPlaceHolder1$txtFirstName', m.firstName);
  setInputByName('ctl00$ContentPlaceHolder1$txtMiddleName', m.middleName);
  setInputByName('ctl00$ContentPlaceHolder1$txtDOB1', m.dateOfBirth);
  setInputByName('ctl00$ContentPlaceHolder1$txtMobileNo', m.mobileNo10);
  return { level: 'ok', message: 'Initial registration fields filled. Review before submitting.' };
}

function fillFirstTimeLogin({ profile }) {
  const m = profile.member;
  const r = profile.registration;
  setInputByName('ctl00$ContentPlaceHolder1$txtOldPassword', r.tempPassword);
  setInputByName('ctl00$ContentPlaceHolder1$txtEmail', m.email);
  setInputByName('ctl00$ContentPlaceHolder1$txtMemPassword', r.newPassword);
  setInputByName('ctl00$ContentPlaceHolder1$txtConfirmMemPassword', r.newPassword);
  return { level: 'ok', message: 'First-time login fields filled.' };
}

async function fillOnlineAccount({ profile, dirHandle, setStatus }) {
  const m = profile.member;
  const r = profile.registration;

  setInputByName('ctl00$ContentPlaceHolder1$cb_txtEmailAddr', m.email);
  setInputByName('ctl00$ContentPlaceHolder1$cb_txtEmailAddr2', m.email);
  if (typeof pageWindow.checkEmailMatch === 'function') pageWindow.checkEmailMatch();

  const questions = [
    { id: 'ctl00_ContentPlaceHolder1_cb_cmbQuestion1', q: r.q1Text, a: r.q1Answer, name: 'ctl00$ContentPlaceHolder1$cb_txtAnswer1' },
    { id: 'ctl00_ContentPlaceHolder1_cb_cmbQuestion2', q: r.q2Text, a: r.q2Answer, name: 'ctl00$ContentPlaceHolder1$cb_txtAnswer2' },
    { id: 'ctl00_ContentPlaceHolder1_cb_cmbQuestion3', q: r.q3Text, a: r.q3Answer, name: 'ctl00$ContentPlaceHolder1$cb_txtAnswer3' },
  ];
  for (const item of questions) {
    await selectRadComboBoxItem(item.id, item.q);
    setInputByName(item.name, item.a);
  }

  setInputByName('ctl00$ContentPlaceHolder1$cb_txtMothersName', r.mothersMaidenName);

  if (r.pobRegion) {
    await selectRadComboBoxItem('ctl00_ContentPlaceHolder1_cb_cmbRegion', r.pobRegion);
    await waitForRadComboOptions('ctl00_ContentPlaceHolder1_cb_cmbProvince');
  }
  if (r.pobProvince) {
    await selectRadComboBoxItem('ctl00_ContentPlaceHolder1_cb_cmbProvince', r.pobProvince);
    await waitForRadComboOptions('ctl00_ContentPlaceHolder1_cb_cmbCityMunicipality');
  }
  if (r.pobCity) {
    await selectRadComboBoxItem('ctl00_ContentPlaceHolder1_cb_cmbCityMunicipality', r.pobCity);
  }

  const otherIdsBtn = document.getElementById('ctl00_ContentPlaceHolder1_upd_radbUpload_ctl01');
  if (otherIdsBtn && !otherIdsBtn.classList.contains('rbChecked')) {
    otherIdsBtn.click();
    await sleep(400);
  }

  await selectRadComboBoxItem('ctl00_ContentPlaceHolder1_upd_cmbIDType1', r.id1Type);
  await selectRadComboBoxItem('ctl00_ContentPlaceHolder1_upd_cmbIDType2', r.id2Type);

  let uploadNote = 'No folder selected — attach files manually or click Select Docs Folder.';
  if (dirHandle) {
    setStatus('Reading document files from selected folder...');
    const statuses = await verifyRequiredFiles(dirHandle, [
      { key: 'id1', label: 'ID 1', fileName: r.id1File },
      { key: 'id2', label: 'ID 2', fileName: r.id2File },
      { key: 'selfie', label: 'Selfie', fileName: r.selfieFile },
    ]);
    const zones = {
      id1: '#ctl00_ContentPlaceHolder1_upd_rauOtherID1 .ruDropZone',
      id2: '#ctl00_ContentPlaceHolder1_upd_rauOtherID2 .ruDropZone',
      selfie: '#ctl00_ContentPlaceHolder1_upd_radbUploadSelfie .ruDropZone',
    };
    let uploaded = 0;
    for (const st of statuses) {
      if (st.found && st.file) {
        uploadFileToDropZone(st.file, zones[st.key]);
        uploaded++;
      }
    }
    uploadNote = `Attached ${uploaded}/${statuses.length} document files.`;
  }

  if (r.checkPrivacy) setCheckbox('#chkPrivacy', true);

  return {
    level: dirHandle ? 'ok' : 'warn',
    message: `Account registration filled. ${uploadNote}`,
  };
}

async function fillMp2Eligibility({ profile, setStatus }) {
  const m = profile.member;
  const r = profile.mp2Registration;

  const memForm = document.getElementById('ContentPlaceHolder1_memForm');
  const memFormVisible =
    memForm && window.getComputedStyle(memForm).display !== 'none' && memForm.offsetWidth > 0;

  if (!memFormVisible) {
    setInputValue('#txtPagibigID', m.mid, { blur: true });
    setInputValue('#txtLastName', m.lastName, { uppercase: true, blur: true });
    setInputValue('#txtFirstName', m.firstName, { uppercase: true, blur: true });

    const dobText = document.getElementById('ContentPlaceHolder1_txtDOB');
    const dobDate = document.getElementById('ContentPlaceHolder1_txtDOB1');
    if (dobDate) {
      if (dobText) dobText.style.display = 'none';
      dobDate.hidden = false;
      dobDate.removeAttribute('hidden');
      setInputValue('#ContentPlaceHolder1_txtDOB1', m.dateOfBirth, { blur: true });
    }

    const validateBtn = document.getElementById('ContentPlaceHolder1_btnValidate');
    if (!validateBtn) return { level: 'warn', message: 'Fields filled, Validate button not found.' };
    validateBtn.click();

    setStatus('Waiting for membership classification modal...');
    try {
      await waitForVisible('#ContentPlaceHolder1_pnlMemClass', 15000);
      await sleep(300);
      const target = CLASSIFICATION_MAP[r.classification] || CLASSIFICATION_MAP.ACTIVE;
      const radio =
        document.getElementById(target.id) ||
        document.querySelector(`input[name="ctl00$ContentPlaceHolder1$que1"][value="${target.value}"]`);
      if (radio) setCheckbox(radio, true, { click: true });

      if (r.autoContinueClass) {
        document.getElementById('ContentPlaceHolder1_btnContMemClass')?.click();
      }
    } catch (err) {
      const errLabel = document.querySelector('#ContentPlaceHolder1_lblModalError')?.textContent?.trim();
      return { level: 'err', message: errLabel || err.message };
    }

    setStatus('Waiting for contact details form...');
    await waitForVisible('#ContentPlaceHolder1_memForm', 15000);
    await sleep(300);
  }

  setSelectValue('#ContentPlaceHolder1_ddlCountryCode', m.countryCode, { jquery: false });
  // MP2Enrollment.aspx requires the 11-digit 09XXXXXXXXX format for +63 (unlike NewReg_Page.aspx which takes 10 digits).
  const digits = String(m.mobileNo10 || '').replace(/\D/g, '');
  const mp2Mobile =
    m.countryCode === '+63' && digits.length === 10 && !digits.startsWith('0')
      ? `0${digits}`
      : digits;
  setInputValue('#txtMobileNo', mp2Mobile, { blur: true });
  if (m.areaCode) setInputValue('#txtAreaCode', m.areaCode, { blur: true });
  if (m.landline) setInputValue('#txtLandline', m.landline, { blur: true });
  setInputValue('#txtEmailAdd', m.email, { blur: true });

  if (r.autoProceed) {
    document.getElementById('ContentPlaceHolder1_btnProceed')?.click();
  }
  return { level: 'ok', message: 'MP2 eligibility & contact details filled.' };
}

async function fillMp2OtherInfo({ profile }) {
  const r = profile.mp2Registration;
  const mopSelect = document.getElementById('ddlPayMode');
  const targetMop = MOP_MAP[r.modeOfPayment] || r.modeOfPayment;

  if (mopSelect && mopSelect.value !== targetMop) {
    await runAndWaitForUpdatePanel(() => {
      mopSelect.value = targetMop;
      mopSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }, ['ContentPlaceHolder1_upPayMode']);
  }

  const savingsInput =
    document.getElementById('txtMonthlySavings') || document.querySelector('[name$="txtMonthlySavings"]');
  if (savingsInput) {
    setInputValue(savingsInput, r.monthlySavings, { skipReadOnly: true, blur: true });
  }

  const fundSelect =
    document.getElementById('ContentPlaceHolder1_ddlFundSource') || document.querySelector('[name$="ddlFundSource"]');
  const targetFund = FUND_MAP[r.sourceOfFunds] || r.sourceOfFunds;
  if (fundSelect && fundSelect.value !== targetFund) {
    await runAndWaitForUpdatePanel(() => {
      fundSelect.value = targetFund;
      fundSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  if (r.autoProceed) {
    document.getElementById('ContentPlaceHolder1_btnProceed')?.click();
  }
  return { level: 'ok', message: 'MP2 savings & source of funds filled.' };
}

async function fillMp2ProofOfIdentity({ profile, dirHandle }) {
  if (!dirHandle) {
    return {
      level: 'warn',
      message: 'Please click "Select Docs Folder" first to attach your ID, selfie, and proof of income.',
    };
  }

  const r = profile.mp2Registration;
  const statuses = await verifyRequiredFiles(dirHandle, [
    { key: 'validId', label: 'Valid ID', fileName: r.validIdFile },
    { key: 'selfieWithId', label: 'Selfie w/ ID', fileName: r.selfieWithIdFile },
    { key: 'proofOfIncome', label: 'Proof of Income', fileName: r.proofOfIncomeFile },
  ]);

  const targets = {
    validId: ['#ctl00_ContentPlaceHolder1_ruValidID .ruDropZone', '#ctl00_ContentPlaceHolder1_ruValidIDfile0'],
    selfieWithId: ['#ctl00_ContentPlaceHolder1_ruSelfiePhoto .ruDropZone', '#ctl00_ContentPlaceHolder1_ruSelfiePhotofile0'],
    proofOfIncome: ['#ctl00_ContentPlaceHolder1_ruFundSource .ruDropZone', '#ctl00_ContentPlaceHolder1_ruFundSourcefile0'],
  };

  let uploaded = 0;
  for (const st of statuses) {
    if (st.found && st.file) {
      const [dz, fi] = targets[st.key];
      uploadFileToDropZone(st.file, dz, fi);
      uploaded++;
    }
  }
  return {
    level: uploaded === statuses.length ? 'ok' : 'warn',
    message: `Attached ${uploaded}/${statuses.length} required files. Wait for uploads to finish before submitting.`,
  };
}

async function fillMp2PaymentStep1({ profile }) {
  const p = profile.mp2Payment;

  const memSelect = document.getElementById('ContentPlaceHolder1_rboMembership');
  if (memSelect && memSelect.value !== p.membershipCategory) {
    setSelectValue(memSelect, p.membershipCategory, { jquery: false });
  }

  const paySelect = document.getElementById('ContentPlaceHolder1_rboPayMode');
  if (paySelect && paySelect.value !== p.paymentMethod) {
    await runAndWaitForUpdatePanel(() => {
      const el = document.getElementById('ContentPlaceHolder1_rboPayMode');
      el.value = p.paymentMethod;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  const memAfter = document.getElementById('ContentPlaceHolder1_rboMembership');
  if (memAfter && memAfter.value !== p.membershipCategory) {
    setSelectValue(memAfter, p.membershipCategory, { jquery: false });
  }

  setInputValue('#ContentPlaceHolder1_txtMID', p.mp2AccountNo);

  const verifyBtn = document.getElementById('ContentPlaceHolder1_btnSearch');
  if (p.autoClickVerify && verifyBtn && verifyBtn.value === 'Verify') {
    await runAndWaitForUpdatePanel(() => {
      document.getElementById('ContentPlaceHolder1_btnSearch')?.click();
    });
  }

  const verifiedName = document.getElementById('ContentPlaceHolder1_txtMembersName')?.value?.trim();
  if (!verifiedName) {
    const errText = document.getElementById('ContentPlaceHolder1_lblError')?.textContent?.trim();
    return { level: 'warn', message: errText || 'Member name not loaded — check your MP2 Account No.' };
  }

  const postbackFields = [
    ['ContentPlaceHolder1_txtAmount', p.amount],
    ['ContentPlaceHolder1_ddlMonthStart', p.monthStart],
    ['ContentPlaceHolder1_ddlYearStart', p.yearStart],
    ['ContentPlaceHolder1_ddlDuration', p.duration],
  ];
  for (const [id, value] of postbackFields) {
    const el = document.getElementById(id);
    if (el && value && el.value !== String(value)) {
      await runAndWaitForUpdatePanel(() => {
        const fresh = document.getElementById(id);
        fresh.value = value;
        fresh.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
  }

  const totalDue = document.getElementById('ContentPlaceHolder1_txtTotal')?.value || '';
  if (p.autoClickNext) {
    (document.getElementById('ContentPlaceHolder1_btnProceed1') || document.getElementById('ContentPlaceHolder1_btnProceed'))?.click();
  }
  return {
    level: 'ok',
    message: `Verified: ${verifiedName}${totalDue ? ` | Total Due: ${totalDue}` : ''}.`,
  };
}

async function fillMp2PaymentStep2({ profile }) {
  const m = profile.member;
  const p = profile.mp2Payment;

  setInputValue('#ContentPlaceHolder1_txtLine1', p.addressLine1);
  setInputValue('#ContentPlaceHolder1_txtLine2', p.addressLine2);
  setInputValue('#ContentPlaceHolder1_txtCityMunicipality', p.cityMunicipality);
  setInputValue('#ContentPlaceHolder1_txtZipCode', p.zipCode);

  setSelectValue('#ContentPlaceHolder1_ddlCountry', [p.country, 'PH', 'PHILIPPINES'], { jquery: false });

  const ccSelect = document.getElementById('ContentPlaceHolder1_ddlCountryCode');
  if (ccSelect) {
    await runAndWaitForUpdatePanel(() => {
      setSelectValue(ccSelect, [m.countryCode, p.country, 'PH', '+63'], { jquery: false });
    });
  }

  const rawPrefix = String(m.mobilePrefix || '').trim();
  const prefixCandidates = rawPrefix.startsWith('0')
    ? [rawPrefix, rawPrefix.slice(1)]
    : [rawPrefix, `0${rawPrefix}`];
  setSelectValue('#ContentPlaceHolder1_ddlPrefix', prefixCandidates, { jquery: false });

  setInputValue('#ContentPlaceHolder1_txtMPN', m.mobileNo7);
  setInputValue('#ContentPlaceHolder1_txtEmail', m.email);

  if (p.agreeTerms) setCheckbox('#ContentPlaceHolder1_chkAgree', true);
  document.getElementById('ContentPlaceHolder1_txtCaptcha')?.focus();

  return { level: 'ok', message: 'Billing & contact filled. Enter CAPTCHA and click Next.' };
}

function detectStep() {
  if (document.getElementById('ctl00_ContentPlaceHolder1_cb_cmbQuestion1')) {
    return { id: 'online_account', label: 'Account Reg', fill: fillOnlineAccount };
  }
  if (document.querySelector('[name="ctl00$ContentPlaceHolder1$txtOldPassword"]')) {
    return { id: 'first_time_login', label: '1st Login', fill: fillFirstTimeLogin };
  }
  if (document.querySelector('[name="ctl00$ContentPlaceHolder1$txtMid"]')) {
    return { id: 'init_account', label: 'Init Reg', fill: fillInitAccount };
  }
  if (document.getElementById('ctl00_ContentPlaceHolder1_ruValidID')) {
    return { id: 'mp2_proof_of_identity', label: 'MP2 ID Upload', fill: fillMp2ProofOfIdentity };
  }
  if (document.getElementById('ddlPayMode')) {
    return { id: 'mp2_other_info', label: 'MP2 Details', fill: fillMp2OtherInfo };
  }
  if (document.getElementById('txtPagibigID') && document.getElementById('ContentPlaceHolder1_btnValidate')) {
    return { id: 'mp2_eligibility', label: 'MP2 Eligibility', fill: fillMp2Eligibility };
  }
  if (document.getElementById('ContentPlaceHolder1_dvOPFPage2') || document.getElementById('ContentPlaceHolder1_txtLine1')) {
    return { id: 'mp2_payment_step2', label: 'MP2 Pay Step 2', fill: fillMp2PaymentStep2 };
  }
  if (document.getElementById('ContentPlaceHolder1_dvOPFPage1') || document.getElementById('ContentPlaceHolder1_txtMID')) {
    return { id: 'mp2_payment_step1', label: 'MP2 Pay Step 1', fill: fillMp2PaymentStep1 };
  }
  return null;
}

createFormFillerWidget({
  id: 'pagibig',
  title: 'Pag-IBIG Filler',
  storageKey: 'ff_profile_pagibig',
  defaults: DEFAULTS,
  schema: SCHEMA,
  detectStep,
  getRequiredFiles,
  pickerId: 'identity-docs',
  exportFilename: 'pagibig-profile.json',
});
