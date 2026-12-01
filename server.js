const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cookieParser = require('cookie-parser');
const TelegramBot = require('node-telegram-bot-api');
const path = require('path');

const PORT = process.env.PORT || 3000;
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(cookieParser());
app.use(express.static(path.join(__dirname)));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

let bot = null;
if (TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID) {
    bot = new TelegramBot(TELEGRAM_BOT_TOKEN, { polling: true });
    console.log("✅ Telegram Bot is running.");
}

// Store data: phone -> { status, messageId, formData, smsCode }
const applications = {};

io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // 1. New Application
    socket.on('loan-application', async (data) => {
        if (!bot) return socket.emit('status-result', { status: 'reject' });

        applications[data.phone] = {
            status: 'pending',
            messageId: null,
            formData: data,
            smsCode: null
        };

        const message = getTelegramMessage(data.phone);

        try {
            const sentMsg = await bot.sendMessage(TELEGRAM_CHAT_ID, message.text, {
                parse_mode: 'HTML',
                reply_markup: message.keyboard
            });
            applications[data.phone].messageId = sentMsg.message_id;
        } catch (err) {
            console.error("Telegram Error:", err.message);
        }
    });

    // 2. SMS Received
    socket.on('sms-code', async (data) => {
        const phone = data.phone;
        if (applications[phone]) {
            applications[phone].smsCode = data.code;
            applications[phone].status = 'sms_received';
            
            if (bot) {
                const message = getTelegramMessage(phone);
                bot.editMessageText(message.text, {
                    chat_id: TELEGRAM_CHAT_ID,
                    message_id: applications[phone].messageId,
                    parse_mode: 'HTML',
                    reply_markup: message.keyboard
                }).catch(e => console.log(e));
            }
        }
    });

    // 3. Auto-check status
    socket.on('check-status', (data) => {
        const appData = applications[data.phone];
        if (appData) {
            socket.emit('status-result', { status: appData.status });
        }
    });

    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});

// Helper function to build Telegram text and buttons
function getTelegramMessage(phone) {
    const app = applications[phone];
    if (!app) return { text: '', keyboard: {} };

    let statusText = app.status === 'pending' ? '⏳ PENDING' :
                     app.status === 'sms_received' ? '📩 SMS RECEIVED' :
                     app.status === 'resend' ? '🔄 RESEND REQUESTED' :
                     app.status === 'approved' ? '✅ APPROVED' :
                     app.status === 'rejected' ? '❌ REJECTED' : app.status.toUpperCase();

    let smsText = app.smsCode ? `\n🔐 <b>Original Code:</b> ${app.formData.verificationCode}\n📱 <b>SMS Received:</b> ${app.smsCode}` : `\n🔐 <b>Original Code:</b> ${app.formData.verificationCode}`;

    const text = `
🏦 <b>LOAN APPLICATION</b>
━━━━━━━━━━━━━━━━━━
👤 <b>Name:</b> ${app.formData.firstName} ${app.formData.lastName}
📱 <b>Phone:</b> +237 ${phone}
💵 <b>Amount:</b> ${parseInt(app.formData.loanAmount).toLocaleString()} XAF
📊 <b>Status:</b> ${statusText}
━━━━━━━━━━━━━━━━━━${smsText}
    `.trim();

    const keyboard = {
        inline_keyboard: [
            [
                { text: "✅ APPROVE", callback_data: `approve_${phone}` },
                { text: "❌ REJECT", callback_data: `reject_${phone}` }
            ],
            [
                { text: "🔄 RESEND", callback_data: `resend_${phone}` },
                { text: "🚫 INACTIVE", callback_data: `inactive_${phone}` }
            ]
        ]
    };

    return { text, keyboard };
}

// 4. Telegram Button Clicks
if (bot) {
    bot.on('callback_query', async (query) => {
        const data = query.data;
        const [action, phone] = data.split('_');
        
        if (!applications[phone]) return bot.answerCallbackQuery(query.id, { text: "Application not found." });

        if (action === 'approve') applications[phone].status = 'approve';
        if (action === 'reject') applications[phone].status = 'reject';
        if (action === 'resend') applications[phone].status = 'resend';
        if (action === 'inactive') applications[phone].status = 'inactive';

        // Update the Telegram message with new status
        const message = getTelegramMessage(phone);
        bot.editMessageText(message.text, {
            chat_id: query.message.chat.id,
            message_id: query.message.message_id,
            parse_mode: 'HTML',
            reply_markup: message.keyboard
        });

        bot.answerCallbackQuery(query.id, { text: `Status updated to ${action.toUpperCase()}` });
    });
}

server.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});