const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const { exec, execFile } = require('child_process');

const client = new Client({
    // LocalAuth saves the session locally so you don't have to scan the QR code every time
    authStrategy: new LocalAuth(),
    webVersionCache: {
        type: 'remote',
        remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html'
    },
    puppeteer: {
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
        headless: 'new'
    }
});

client.on('loading_screen', (percent, message) => {
    console.log(`[LOADING] ${percent}% - ${message}`);
});

client.on('auth_failure', msg => {
    console.error('[ERROR] Authentication failed:', msg);
});

client.on('disconnected', (reason) => {
    console.log('[ERROR] Client disconnected:', reason);
});

client.on('qr', (qr) => {
    // Generate and scan this code with your phone
    qrcode.generate(qr, { small: true });
    console.log('\n======================================================');
    console.log('Please scan the QR code above using your WhatsApp app.');
    console.log('Go to Settings > Linked Devices > Link a Device');
    console.log('======================================================\n');
});

client.on('ready', () => {
    console.log('\n======================================================');
    console.log('Client is successfully authenticated and ready!');
    console.log('To run a terminal command, start with "/run ". Example: /run dir');
    console.log('To prompt your local AI, start with "/ai ". Example: /ai Hello!');
    console.log('======================================================\n');
});

// We use 'message_create' to trigger on any message in the group
client.on('message_create', async (msg) => {
    console.log(`\n[RAW DEBUG] Saw message! from: ${msg.from} | to: ${msg.to}`);
    
    if (!msg.body) {
        return; // Ignore empty messages or media without text
    }

    console.log(`[DEBUG] Message text: "${msg.body}"`);

    // SECURITY CHECK: Allow commands sent by YOU in any chat (including the "Message Yourself" chat)
    // We use msg.fromMe to verify you sent it, bypassing the @c.us vs @lid ID mismatch.
    if (!msg.fromMe) {
        console.log(`[DEBUG] Ignored message (Not sent by you)`);
        return;
    }

    const text = msg.body.trim().toLowerCase();

    // Terminal execution has been removed for security reasons.
    
    // 2. Local AI Execution (Antigravity CLI)
    if (text.startsWith('/ai')) {
        const promptMatch = msg.body.match(/(?:\/ai\s*)(.*)/i);
        const prompt = promptMatch ? promptMatch[1].trim() : '';
        
        if (!prompt) return;
        
        console.log(`\n[+] Received AI prompt: ${prompt}`);
        
        // Let the user know the AI is processing, as it can take a few seconds
        msg.reply('_Thinking..._').catch(console.error);
        
        // Execute 'agy --print "<prompt>"'
        execFile('agy', ['--print', prompt], { maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
            let replyText = `*AI Response:*\n\n`;
            
            if (error) replyText += `*Error:*\n\`\`\`${error.message}\`\`\`\n`;
            if (stderr) replyText += `*stderr:*\n\`\`\`${stderr}\`\`\`\n`;
            if (stdout) {
                const trimmed = stdout.trim();
                const truncatedStdout = trimmed.length > 3500 ? trimmed.substring(0, 3500) + '\n...[TRUNCATED]' : trimmed;
                replyText += `${truncatedStdout}`;
            }
            
            msg.reply(replyText)
                .then(() => console.log('[+] AI result sent successfully.'))
                .catch(err => console.error('[-] Failed to send AI result:', err));
        });
    }
});

// Start the client
console.log('Starting WhatsApp CLI client...');
client.initialize();
