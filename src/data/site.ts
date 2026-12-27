// Business details. Change them here and the whole site updates.
export const site = {
  name: 'Annotyra',
  url: 'https://www.annotyra.com',
  email: 'wazir@annotyra.com',
  phone: '+92 349 889 3303',
  whatsapp: 'https://wa.me/923498893303',
  hours: 'Monday to Saturday, 9 AM to 6 PM (UTC+5)',
  // Add company profile links (LinkedIn page, Upwork agency). They appear in the footer and in Google's data.
  // Form delivery. The old site's FormSubmit address, already activated for annotyra.com.
  // Set to '' to send through this site's own /api/contact with your GoDaddy mailbox instead (see README).
  formEndpoint: 'https://formsubmit.co/ajax/wazir@annotyra.com',
  upworkAgency: 'https://www.upwork.com/agencies/2083887998875625150/',
  profiles: [{ label: 'Upwork agency', url: 'https://www.upwork.com/agencies/2083887998875625150/' }] as { label: string; url: string }[],
};
// Add ONLY real, approved client quotes. The section appears on the home page once this has entries.
export const testimonials: { quote: string; name: string; role: string }[] = [];
// Your own recorded video. Save it in public/video/ and set src: '/video/sample.mp4'. The section appears on the home page.
export const footage = { src: '', poster: '', title: 'Real footage from our team' };
// Leadership shown on the About page.
export const leadership: { name: string; role: string }[] = [
  { name: 'Wazir Ali Haideri', role: 'CEO' },
  { name: 'Najm Ud Deen', role: 'QA lead' },
  { name: 'Wazir Ayaz', role: 'Business manager' },
];
export type Faq = { q: string; a: string };
export const generalFaqs: Faq[] = [
  { q: 'What happens in the free consultation?', a: 'A short video or WhatsApp call about your model and your data. We help you choose label types, formats, quality checks and, for robotics, the camera and task setup. You leave with a written summary and a quote. There is no charge and no obligation.' },
  { q: 'Can we see your work before paying?', a: 'Yes. Send a small sample of your data, or a description of the task you want filmed, and we return a free test delivery. You check it against your own standard and then decide.' },
  { q: 'What do you need to give a quote?', a: 'Four things: the data type, the approximate volume, your class list or task list, and the file format you need back. Example files help most. If you do not have guidelines yet, we can draft them with you.' },
  { q: 'Can we hire you through Upwork?', a: 'Yes. You can book a free consultation, a sample or a full project through our Upwork agency, with Upwork handling contracts and payments. Or work with us directly, whichever you prefer.' },
  { q: 'Which annotation tools do you use?', a: 'CVAT, Roboflow, Label Studio, LabelImg and LabelMe. We can also work inside your own tool if you give our annotators accounts.' },
  { q: 'Which formats do you deliver?', a: 'COCO, YOLO, Pascal VOC, JSON and CSV as standard. For robotics projects we agree the episode format with you during the sample.' },
  { q: 'How do you handle confidential data?', a: 'We can sign your NDA before you send anything, and we can work inside your storage or your annotation tool so files stay under your control. Tell us your retention rules and we follow them.' },
  { q: 'Which hours do you work?', a: 'Monday to Saturday, 9 AM to 6 PM UTC+5. That overlaps with the full morning in Europe, and we can schedule calls outside those hours for clients in the Americas. We answer messages within 24 hours.' },
];
