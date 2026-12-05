import { loadEnvConfig } from "@next/env";
import { withDatabase } from "./db";
import bcrypt from "bcryptjs";
import { loadDB, saveDB, resetDB, uid, nowISO, notify } from "./db";

async function seed() {
  if (process.env.NODE_ENV === "production" || (process.env.TURSO_DATABASE_URL && !process.env.TURSO_DATABASE_URL.startsWith("file:"))) throw new Error("Demo seeding is local-only");
  resetDB();
  const db = loadDB();
  const hash = await bcrypt.hash("password123", 10);
  const t = nowISO();

  const admin = { id: uid(), email: "admin@acad.test", passwordHash: hash, name: "Acad Admin", username: "acadadmin", role: "ADMIN" as const, avatar: "", bio: "Platform administrator.", country: "Nigeria", languages: ["English"], skills: [], sellerLevel: "—", rating: 5, ratingCount: 0, balance: 0, earnings: 0, pendingClearance: 0, isOnline: true, isVerified: true, memberSince: t, createdAt: t, updatedAt: t };
  const seller1 = { id: uid(), email: "sarah@acad.test", passwordHash: hash, name: "Sarah Okafor", username: "sarahcodes", role: "SELLER" as const, avatar: "", bio: "Full-stack developer & final-year project specialist. 6+ years building web/mobile apps for students and startups.", country: "Nigeria", languages: ["English", "French"], skills: ["React", "Node.js", "Python", "Final Year Projects"], sellerLevel: "Level 2 Seller", rating: 4.9, ratingCount: 128, balance: 1240, earnings: 8450, pendingClearance: 320, isOnline: true, isVerified: true, memberSince: t, createdAt: t, updatedAt: t };
  const seller2 = { id: uid(), email: "michael@acad.test", passwordHash: hash, name: "Michael Adeyemi", username: "mike_research", role: "SELLER" as const, avatar: "", bio: "PhD researcher in Data Science. Thesis, dissertation and literature review expert with 40+ publications.", country: "United Kingdom", languages: ["English"], skills: ["Thesis Writing", "Data Analysis", "SPSS", "Python"], sellerLevel: "Top Rated Seller", rating: 5.0, ratingCount: 96, balance: 980, earnings: 11200, pendingClearance: 450, isOnline: true, isVerified: true, memberSince: t, createdAt: t, updatedAt: t };
  const seller3 = { id: uid(), email: "fatima@acad.test", passwordHash: hash, name: "Fatima Bello", username: "fatima_writes", role: "SELLER" as const, avatar: "", bio: "Academic writer & business consultant. Essays, case studies and business plans delivered on time, every time.", country: "Nigeria", languages: ["English", "Hausa"], skills: ["Essay Writing", "Business Plans", "Case Studies"], sellerLevel: "Level 1 Seller", rating: 4.8, ratingCount: 64, balance: 620, earnings: 3900, pendingClearance: 180, isOnline: false, isVerified: true, memberSince: t, createdAt: t, updatedAt: t };
  const buyer1 = { id: uid(), email: "buyer@acad.test", passwordHash: hash, name: "Chinedu Eze", username: "chinedu_e", role: "BUYER" as const, avatar: "", bio: "Computer Science student, University of Ibadan.", country: "Nigeria", languages: ["English"], skills: [], sellerLevel: "—", rating: 0, ratingCount: 0, balance: 500, earnings: 0, pendingClearance: 0, isOnline: true, isVerified: true, memberSince: t, createdAt: t, updatedAt: t };
  const buyer2 = { id: uid(), email: "amina@acad.test", passwordHash: hash, name: "Amina Yusuf", username: "amina_y", role: "BUYER" as const, avatar: "", bio: "Business Administration student.", country: "Nigeria", languages: ["English"], skills: [], sellerLevel: "—", rating: 0, ratingCount: 0, balance: 350, earnings: 0, pendingClearance: 0, isOnline: false, isVerified: true, memberSince: t, createdAt: t, updatedAt: t };

  db.users.push(admin, seller1, seller2, seller3, buyer1, buyer2);

  const gigs = [
    {
      id: uid(), sellerId: seller1.id, title: "I will build your final year project — web, mobile or AI system with full documentation",
      category: "Projects", subcategory: "Final Year Projects", discipline: "Computer Science", institutionType: "University",
      description: "Complete final-year project delivered end-to-end: working software + full project documentation (Chapters 1–5), source code, database, user manual and deployment guide. I specialise in React/Node, Flutter, Python/Django and AI/ML projects. Every project is original, well-documented and demonstrated on a live link. You get revisions until you are satisfied.",
      tags: ["final year project", "react", "flutter", "python", "documentation"],
      images: ["https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=900&q=80", "https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=900&q=80"],
      packages: [
        { name: "Basic", price: 150, deliveryDays: 14, revisions: 1, features: ["Working core system", "Source code", "Chapter 1–2 documentation"] },
        { name: "Standard", price: 300, deliveryDays: 21, revisions: 2, features: ["Full system + admin panel", "Complete documentation Ch.1–5", "Database + deployment", "2 revisions"] },
        { name: "Premium", price: 550, deliveryDays: 30, revisions: 4, features: ["Everything in Standard", "Mobile + Web versions", "Live demo & video walkthrough", "1 month free support"] },
      ],
      extras: [{ name: "Express delivery (7 days)", price: 80, days: 7 }, { name: "Plagiarism report (Turnitin-style)", price: 25, days: 0 }],
      faqs: [{ q: "Do you provide documentation?", a: "Yes — full Chapters 1–5 with diagrams, ERD, DFD and user manual in Standard and Premium." }, { q: "Can you deploy it live?", a: "Yes, I deploy on Vercel/Render and give you the live link plus admin credentials." }],
      requirements: "Tell me your project topic, tech stack preference, and any specific features you need.",
      status: "ACTIVE", views: 3421, ordersCount: 47, rating: 4.9, ratingCount: 41, createdAt: t, updatedAt: t,
    },
    {
      id: uid(), sellerId: seller2.id, title: "I will write your thesis, dissertation or literature review — PhD level research",
      category: "Research & Thesis", subcategory: "Thesis Writing", discipline: "Data Science", institutionType: "University",
      description: "PhD-level academic writing with proper Harvard/APA referencing, original research and statistical analysis (SPSS, Python, R). I have supervised 100+ theses across Computer Science, Business, Education and Health Sciences. Delivered in chapters so you can review progress at every stage.",
      tags: ["thesis", "dissertation", "literature review", "phd", "research"],
      images: ["https://images.unsplash.com/photo-1457369804613-52c61a468e7d?w=900&q=80"],
      packages: [
        { name: "Basic", price: 200, deliveryDays: 10, revisions: 1, features: ["1 chapter (up to 5,000 words)", "Harvard/APA references"] },
        { name: "Standard", price: 450, deliveryDays: 21, revisions: 2, features: ["3 chapters", "Literature review", "Data analysis included"] },
        { name: "Premium", price: 900, deliveryDays: 45, revisions: 4, features: ["Full thesis (all chapters)", "Abstract + references", "Plagiarism report", "Supervisor feedback revisions"] },
      ],
      extras: [{ name: "Express delivery", price: 120, days: 5 }, { name: "Turnitin similarity report", price: 30, days: 0 }],
      faqs: [{ q: "Which referencing style?", a: "Harvard, APA 7th, MLA, Vancouver — tell me your institution's style." }],
      requirements: "Share your topic, institution guidelines, referencing style and deadline.",
      status: "ACTIVE", views: 2104, ordersCount: 33, rating: 5.0, ratingCount: 28, createdAt: t, updatedAt: t,
    },
    {
      id: uid(), sellerId: seller3.id, title: "I will write your essay, assignment or case study — 24 hour delivery available",
      category: "Assignments", subcategory: "Essay Writing", discipline: "Business Administration", institutionType: "University",
      description: "High-quality academic essays and assignments with proper referencing, original content and fast turnaround. Business, Management, Economics, Sociology and Psychology specialities. Every paper is proofread and plagiarism-checked before delivery.",
      tags: ["essay", "assignment", "case study", "business", "24 hour"],
      images: ["https://images.unsplash.com/photo-1455390582262-044cdead277a?w=900&q=80"],
      packages: [
        { name: "Basic", price: 35, deliveryDays: 3, revisions: 1, features: ["Up to 1,000 words", "Harvard references", "1 revision"] },
        { name: "Standard", price: 70, deliveryDays: 5, revisions: 2, features: ["Up to 2,500 words", "Case study analysis", "2 revisions"] },
        { name: "Premium", price: 140, deliveryDays: 7, revisions: 3, features: ["Up to 5,000 words", "Full research + data", "Plagiarism report"] },
      ],
      extras: [{ name: "24-hour express", price: 40, days: 1 }, { name: "Slides (10 slides)", price: 30, days: 1 }],
      faqs: [{ q: "How fast can you deliver?", a: "24 hours for essays up to 2,000 words with the express extra." }],
      requirements: "Send the assignment brief, word count, referencing style and deadline.",
      status: "ACTIVE", views: 1876, ordersCount: 89, rating: 4.8, ratingCount: 52, createdAt: t, updatedAt: t,
    },
    {
      id: uid(), sellerId: seller1.id, title: "I will design and build your engineering simulation — MATLAB, Simulink or CAD",
      category: "Engineering", subcategory: "Simulations", discipline: "Engineering", institutionType: "Polytechnic",
      description: "Engineering simulations and CAD designs: MATLAB/Simulink models, AutoCAD/SolidWorks drawings, circuit simulations (Proteus/Multisim) and control systems. Full report included.",
      tags: ["matlab", "simulink", "cad", "simulation", "engineering"],
      images: ["https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=900&q=80"],
      packages: [
        { name: "Basic", price: 60, deliveryDays: 5, revisions: 1, features: ["Single simulation model", "Brief report"] },
        { name: "Standard", price: 130, deliveryDays: 10, revisions: 2, features: ["Full system simulation", "Detailed report + graphs"] },
        { name: "Premium", price: 250, deliveryDays: 14, revisions: 3, features: ["Everything in Standard", "Optimisation study", "Presentation slides"] },
      ],
      extras: [{ name: "Express delivery", price: 50, days: 3 }],
      faqs: [],
      requirements: "Share the problem statement and any reference materials.",
      status: "ACTIVE", views: 943, ordersCount: 18, rating: 4.9, ratingCount: 12, createdAt: t, updatedAt: t,
    },
  ];
  db.gigs.push(...gigs);

  // Sample completed order + review + conversation
  const order = {
    id: uid(), gigId: gigs[2].id, buyerId: buyer1.id, sellerId: seller3.id,
    packageTier: 1, packageName: "Standard", price: 70, extrasTotal: 0, serviceFee: 3.5, total: 73.5,
    status: "COMPLETED" as const, requirements: "Case study on Unilever Nigeria marketing strategy, 2,500 words, Harvard.",
    dueDate: new Date(Date.now() + 86400000 * 2).toISOString(), deliveredAt: t, completedAt: t,
    revisionsUsed: 1, revisionsAllowed: 2, deliveryFiles: ["Case_Study_Unilever.docx"], deliveryNote: "Delivered with references and plagiarism report.",
    escrowStatus: "RELEASED", autoCompleteAt: null, createdAt: t, updatedAt: t,
  };
  db.orders.push(order);
  db.reviews.push({ id: uid(), orderId: order.id, gigId: gigs[2].id, buyerId: buyer1.id, sellerId: seller3.id, rating: 5, comment: "Excellent work, delivered a day early and the referencing was perfect. Highly recommended!", createdAt: t });
  const conv = { id: uid(), buyerId: buyer1.id, sellerId: seller3.id, gigId: gigs[2].id, orderId: order.id, lastMessage: "Thank you! Please let me know if you need any changes.", lastAt: t, unreadBuyer: 0, unreadSeller: 0, createdAt: t };
  db.conversations.push(conv);
  db.messages.push(
    { id: uid(), conversationId: conv.id, senderId: buyer1.id, receiverId: seller3.id, gigId: gigs[2].id, orderId: order.id, body: "Hello Fatima, I need a case study on Unilever Nigeria for my Business Strategy assignment. 2,500 words, Harvard referencing.", attachment: "", isRead: true, createdAt: t },
    { id: uid(), conversationId: conv.id, senderId: seller3.id, receiverId: buyer1.id, gigId: gigs[2].id, orderId: order.id, body: "Hello Chinedu! I can do that. I will deliver within 5 days with full analysis. Please place the order so we can start.", attachment: "", isRead: true, createdAt: t },
    { id: uid(), conversationId: conv.id, senderId: seller3.id, receiverId: buyer1.id, gigId: gigs[2].id, orderId: order.id, body: "Thank you! Please let me know if you need any changes.", attachment: "Case_Study_Unilever.docx", isRead: true, createdAt: t },
  );
  notify(db, buyer1.id, "Order completed", "Your order with Fatima Bello was completed. Leave a review!", "/orders");
  notify(db, seller3.id, "New order", "You have a new order from Chinedu Eze.", "/dashboard");

  saveDB();
  console.log("✅ Acad seed complete");
  console.log("Demo logins (password: password123):");
  console.log("  Buyer:  buyer@acad.test");
  console.log("  Seller: sarah@acad.test | michael@acad.test | fatima@acad.test");
  console.log("  Admin:  admin@acad.test");
}

loadEnvConfig(process.cwd());
withDatabase(seed).catch(error => { console.error(error); process.exitCode = 1; });
