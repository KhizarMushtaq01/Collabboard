let client = null;

if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_ACCOUNT_SID.startsWith('AC')) {
  const twilio = require('twilio');
  client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  console.log('✅ Twilio SMS service enabled');
} else {
  console.warn('⚠️ Twilio not configured - SMS features disabled');
  // Create mock client
  client = {
    messages: {
      create: (params) => {
        console.log('📱 SMS would be sent:', params);
        return Promise.resolve({ sid: 'mock-message-id' });
      }
    }
  };
}

module.exports = client;