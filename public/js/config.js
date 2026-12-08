// ===== VY E-Services: main settings (edit only this file) =====
window.VY = {
  name: 'VY E-Services',
  phone: '9325099752',            // for calls
  whatsapp: '919325099752',       // WhatsApp (91 + number)
  email: 'yashbhingarde3@gmail.com',
  upiId: 'yashbhingarde3@okicici', // e.g. 'yourname@okaxis' (UPI QR on receipts)
  googleReviewLink: '',           // Google Business review link (QR on receipts)
  workHours: { start: 9, end: 21 },  // for the "Online now" badge (24-hour format)

  // Hero animation frames: add frame-0001.jpg ... to frames/ and set the count
  frames: {
    count: 0,
    path: (i) => `frames/frame-${String(i).padStart(4, '0')}.jpg`,
  },
};
