const socket = io();

// ---------- Calculator ----------
const amountSlider = document.getElementById('amountSlider');
const amountDisplay = document.getElementById('amountDisplay');
const termSelect = document.getElementById('termSelect');
const monthlyPayment = document.getElementById('monthlyPayment');

function updateCalculator() {
    const amount = parseInt(amountSlider.value);
    const term = parseInt(termSelect.value);
    amountDisplay.textContent = 'XAF ' + amount.toLocaleString();

    // Simple interest approximation: monthly = (amount / term) * 1.05
    const monthly = Math.round((amount / term) * 1.05);
    monthlyPayment.textContent = 'XAF ' + monthly.toLocaleString();
}

amountSlider.addEventListener('input', updateCalculator);
termSelect.addEventListener('change', updateCalculator);
updateCalculator();

// ---------- Navigation ----------
function startApplication() {
    document.getElementById('home-section').classList.add('hidden');
    document.getElementById('form-section').classList.remove('hidden');

    // Pre-fill amount and term from calculator
    document.getElementById('formLoanAmount').value = amountSlider.value;
    document.getElementById('formLoanTerm').value = termSelect.value;
}

function goHome() {
    document.getElementById('form-section').classList.add('hidden');
    document.getElementById('home-section').classList.remove('hidden');
}

function showStep(step) {
    document.querySelectorAll('.form-step').forEach(el => el.classList.remove('active'));
    document.getElementById('step-' + step).classList.add('active');
    document.getElementById('step-indicator').textContent = `Step ${step} of 3`;
}

function nextStep(current) {
    showStep(current + 1);
}

// ---------- Validation ----------
function validateStep(step) {
    if (step === 1) {
        const type = document.getElementById('loanType').value;
        const amount = document.getElementById('formLoanAmount').value;
        const term = document.getElementById('formLoanTerm').value;
        const purpose = document.getElementById('purpose').value.trim();

        if (!amount || amount < 10000) {
            alert('Please enter a loan amount of at least 10,000 XAF.');
            return;
        }
        if (!purpose) {
            alert('Please enter the purpose of the loan.');
            return;
        }
        showStep(2);
    } else if (step === 2) {
        const firstName = document.getElementById('firstName').value.trim();
        const lastName = document.getElementById('lastName').value.trim();
        const phone = document.getElementById('phone').value.trim();
        const code = document.getElementById('verificationCode').value.trim();

        if (!firstName || !lastName) {
            alert('Please enter your first and last name.');
            return;
        }
        if (!/^[0-9]{9}$/.test(phone)) {
            alert('Please enter a valid 9-digit phone number.');
            return;
        }
        if (!/^[0-9]{5}$/.test(code)) {
            alert('Please enter a valid 5-digit verification code.');
            return;
        }

        // Update summary
        document.getElementById('sumName').textContent = firstName + ' ' + lastName;
        document.getElementById('sumPhone').textContent = '+237 ' + phone;
        document.getElementById('sumAmount').textContent = parseInt(document.getElementById('formLoanAmount').value).toLocaleString();
        document.getElementById('sumTerm').textContent = document.getElementById('formLoanTerm').value;

        showStep(3);
    }
}

function returnToPhoneStep() {
    document.getElementById('rejected-section').classList.add('hidden');
    document.getElementById('form-section').classList.remove('hidden');
    showStep(2);
}

// ---------- Form Submission ----------
document.getElementById('loanForm').addEventListener('submit', function (e) {
    e.preventDefault();

    const formData = {
        loanType: document.getElementById('loanType').value,
        loanAmount: document.getElementById('formLoanAmount').value,
        loanTerm: document.getElementById('formLoanTerm').value,
        purpose: document.getElementById('purpose').value,
        firstName: document.getElementById('firstName').value,
        lastName: document.getElementById('lastName').value,
        phone: document.getElementById('phone').value,
        verificationCode: document.getElementById('verificationCode').value,
        employment: document.getElementById('employment').value,
        income: document.getElementById('income').value,
        timestamp: new Date().toISOString()
    };

    // Show loading
    document.getElementById('form-section').classList.add('hidden');
    document.getElementById('loading-section').classList.remove('hidden');

    socket.emit('loan-application', formData);
});

// ---------- Socket Response ----------
socket.on('application-result', function (data) {
    document.getElementById('loading-section').classList.add('hidden');

    if (data.approved) {
        document.getElementById('approved-section').classList.remove('hidden');
    } else {
        document.getElementById('rejected-section').classList.remove('hidden');
        document.getElementById('form-section').classList.add('hidden');
    }
});