// ===== VY E-Services : मुख्य settings (फक्त इथे बदल करा) =====
window.VY = {
  name: 'VY E-Services',
  phone: '9325099752',            // Call साठी
  whatsapp: '919325099752',       // WhatsApp (91 + नंबर)
  email: 'yashbhingarde3@gmail.com',
  upiId: '',                      // उदा. 'yourname@okaxis' (bill वर UPI QR साठी)
  googleReviewLink: '',           // Google Business review link (bill वर QR साठी)
  workHours: { start: 9, end: 21 },  // "आता Online" दाखवायला (24 तास format)

  // Hero animation frames: frames/ folder मध्ये frame-0001.jpg ... टाकले की count लिहा
  frames: {
    count: 0,
    path: (i) => `frames/frame-${String(i).padStart(4, '0')}.jpg`,
  },
};
