// Copy and field rules for the forms that replace the old email addresses.
// Pure data only, so the browser form and the server validation share it.

export const MESSAGE_STATUSES = ["new", "handled", "closed"];
export const INQUIRY_STATUSES = ["new", "contacted", "closed"];

export const MESSAGE_KINDS = {
  tip: {
    label: "News tip",
    title: "Send a tip or feedback",
    intro:
      "Tell the newsroom what you know and how we can check it. If it is a correction, use the corrections form instead.",
    submit: "Send to the newsroom",
    subjectLabel: "What is this about?",
    messageLabel: "Your tip or feedback",
    messagePlaceholder: "What happened, who is involved, and how you know.",
    needSubject: true
  },
  correction: {
    label: "Correction",
    title: "Request a correction",
    intro:
      "Tell us what is wrong in a story and, where you can, what the correct position is. Every request is read by an editor.",
    submit: "Send correction request",
    messageLabel: "What needs correcting?",
    messagePlaceholder: "Quote the part of the story that is wrong and give us the correct information.",
    showLink: true,
    linkLabel: "Link to the story",
    needLink: true
  },
  careers: {
    label: "Job application",
    title: "Apply to the newsroom",
    intro:
      "Fellowships, freelance commissions and internships are handled here. Send a short note about you, the role you want, and links to two or three published clips.",
    submit: "Send application",
    showPhone: true,
    showRole: true,
    roles: ["Editorial fellowship", "Freelance reporter or writer", "Photography or video", "Data journalism", "Internship", "Something else"],
    messageLabel: "Cover note",
    messagePlaceholder: "Your experience, the stories you want to report, and your availability.",
    showPortfolio: true,
    portfolioLabel: "Links to published work"
  },
  privacy: {
    label: "Privacy request",
    title: "Privacy request",
    intro:
      "Ask us to correct or delete the details we hold about your account. We reply once we have confirmed the request is yours.",
    submit: "Send privacy request",
    messageLabel: "What should we correct or delete?",
    messagePlaceholder: "Tell us the account email and what you want changed.",
    needSubject: false
  }
};

export const MESSAGE_KIND_ORDER = ["tip", "correction", "careers", "privacy"];
