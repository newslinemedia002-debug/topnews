// Copy for the standing pages linked from the site footers. Kept in one place
// so the routes stay thin and the wording cannot drift between pages.

import { SITE_NAME } from "./shared.js";

export const SITE_PAGES = {
  about: {
    path: "/about",
    title: "About Top News Kenya",
    description:
      "Who we are, what we publish and how the Top News Kenya newsroom works.",
    updated: "November 2026",
    intro:
      "Top News Kenya is a digital newsroom based in Nairobi, publishing breaking news, politics, business, world affairs, sport, entertainment and opinion for readers in Kenya and the diaspora.",
    sections: [
      {
        heading: "What we publish",
        body: [
          "We cover the stories that shape the day in Kenya and the region: government and Parliament, the economy and markets, counties, courts, security, sport and culture.",
          "Alongside our own desk work, the front page carries headlines from partner newsrooms and wire services. Every wire story names its source so you always know who reported it."
        ]
      },
      {
        heading: "How we work",
        body: [
          "Accuracy comes before speed. Stories are checked against primary sources, public records and people who know the subject before they are published, and editors review copy before it goes live.",
          "When we cannot confirm something, we say so or we leave it out. When we get something wrong, we correct it openly."
        ]
      },
      {
        heading: "Independence",
        body: [
          "Editorial decisions are made by the newsroom. Advertisers, sponsors and political interests do not see stories before publication and cannot commission or suppress coverage."
        ]
      },
      {
        heading: "Talk to us",
        body: [
          "Send tips and feedback with the form on this page. Correction requests are handled under our fact-checking policy and can be sent from the Fact-Checking Policy page."
        ]
      }
    ]
  },

  "editorial-code": {
    path: "/editorial-code",
    title: "Editorial Code of Conduct",
    description:
      "The standards Top News Kenya journalists follow on accuracy, fairness, independence and corrections.",
    updated: "November 2026",
    intro:
      "This code sets out the standards every journalist and contributor writing for Top News Kenya is expected to follow.",
    sections: [
      {
        heading: "Accuracy comes first",
        body: [
          "Every claim in a story must be supported by a source we can name to an editor, even where the source is not named in the published piece.",
          "Quotes are reported as spoken. Numbers are checked against the original document, not a summary of it."
        ]
      },
      {
        heading: "Independence",
        body: [
          "We do not accept payment, gifts or hospitality that could reasonably be seen to influence coverage.",
          "Journalists declare any personal, financial or family interest in a subject to their editor before working on it."
        ]
      },
      {
        heading: "Fairness and right of reply",
        body: [
          "People and organisations facing criticism are given a fair opportunity to respond before publication, with enough detail to answer the substance of the allegation.",
          "We report what a subject says, including a denial, in the same story."
        ]
      },
      {
        heading: "Privacy and harm",
        body: [
          "We publish private information only where there is a clear public interest that outweighs the harm to the individual.",
          "We take particular care with children, victims of crime, and people in distress."
        ]
      },
      {
        heading: "News and opinion",
        body: [
          "News reporting is separated from comment. Opinion pieces are labelled as opinion and carry the writer's name.",
          "Analysis may draw conclusions, but it must still be grounded in facts a reader can check."
        ]
      },
      {
        heading: "Sponsored content",
        body: [
          "Paid content is clearly labelled and visually distinct from editorial. The newsroom does not write or edit it."
        ]
      },
      {
        heading: "Accountability",
        body: [
          "Breaches of this code are reviewed by the editorial lead. Serious or repeated breaches can end a contributor relationship."
        ]
      }
    ]
  },

  "fact-checking": {
    path: "/fact-checking",
    title: "Fact-Checking Policy",
    description:
      "How Top News Kenya verifies claims, sources, images and statistics before publication.",
    updated: "November 2026",
    intro:
      "This policy explains how we check what we publish, and what we do when a check fails.",
    sections: [
      {
        heading: "How a story is verified",
        body: [
          "Reporters confirm the central claim with at least one primary source — a document, a record, or a person with direct knowledge — before it is written up.",
          "Where a story relies on a single source, an editor decides whether the claim is strong enough to publish and how it is attributed."
        ]
      },
      {
        heading: "Sourcing standards",
        body: [
          "Anonymous sources are used only when the information is important and cannot be obtained on the record. Editors know the source's identity.",
          "Social media posts are treated as unverified claims until they are confirmed independently."
        ]
      },
      {
        heading: "Wire and partner copy",
        body: [
          "Headlines from partner newsrooms are published with the source named. We do not rewrite or embellish wire copy.",
          "If a wire story is later corrected by its publisher, we update the headline and summary we carry."
        ]
      },
      {
        heading: "Images and video",
        body: [
          "We check the origin of photographs and footage before publishing. Where an image is illustrative or from an archive, the caption says so.",
          "We do not publish generated or manipulated imagery as if it were a record of a real event."
        ]
      },
      {
        heading: "Statistics and polls",
        body: [
          "Numbers are traced to their original dataset or publication. Polls are reported with the pollster, sample size, fieldwork dates and margin of error."
        ]
      },
      {
        heading: "When we get it wrong",
        body: [
          "Corrections are published on the story itself, stating what was wrong and what is now correct. Significant corrections are also noted on the front page.",
          "Use the form on this page to request a correction and include a link to the story. An editor reviews every request."
        ]
      }
    ]
  },

  careers: {
    path: "/careers",
    title: "Careers & Fellowships",
    description:
      "Editorial fellowships, freelance commissions and internships with the Top News Kenya newsroom.",
    updated: "November 2026",
    intro:
      "We are a small, fast-moving newsroom in Nairobi and we work with reporters, editors, photographers and data journalists who care about getting the story right.",
    sections: [
      {
        heading: "Editorial fellowships",
        body: [
          "Our fellowship is for early-career Kenyan journalists who want to report on a beat in depth. Fellows work with an editor on a defined project over three to six months.",
          "We look for a clear story idea, evidence you can report it, and a willingness to be edited."
        ]
      },
      {
        heading: "Freelance contributors",
        body: [
          "We commission freelance news, features, analysis and photography. Pitches should explain the story, why it matters now, and who you will speak to.",
          "We pay on publication and we agree the fee before work starts."
        ]
      },
      {
        heading: "Internships",
        body: [
          "Internships run for three months in reporting, social and audience, or product. You will file real stories, not fetch quotes."
        ]
      },
      {
        heading: "How to apply",
        body: [
          "Apply with the form on this page: a short note about you, the role you are applying for, and links to two or three published clips.",
          "We reply to every application we can take forward. There is no fee at any stage."
        ]
      }
    ]
  },

  advertise: {
    path: "/advertise",
    title: "Advertise With Us",
    description:
      "Reach Top News Kenya's Kenyan and diaspora audience with display, sponsored and newsletter placements.",
    updated: "November 2026",
    intro:
      "Top News Kenya reaches readers across Kenya and the diaspora who follow politics, business, sport and culture through the day.",
    sections: [
      {
        heading: "Our audience",
        body: [
          "Our readers are professionals, business owners, students and Kenyans abroad. Most arrive on mobile, directly or from search and social.",
          "We can share current traffic figures and audience breakdowns on request."
        ]
      },
      {
        heading: "Formats",
        list: [
          "Display placements across the front page and section pages",
          "Sponsored articles, clearly labelled as paid content",
          "Placements in the Morning Briefing newsletter",
          "Partnerships around events and special reports"
        ],
        body: [
          "Creative is reviewed before it runs. We do not accept advertising that misleads readers or imitates news reporting."
        ]
      },
      {
        heading: "Editorial independence",
        body: [
          "Advertising has no influence on what we report or how we report it. Sponsored content is produced outside the newsroom and marked as such."
        ]
      },
      {
        heading: "Get in touch",
        body: [
          "Use the enquiry form on this page to send your objective, formats, budget and preferred dates straight to the advertising desk. We reply with a rate card, usually within one working day."
        ]
      }
    ]
  },

  privacy: {
    path: "/privacy",
    title: "Privacy Policy",
    description:
      "What Top News Kenya collects when you read, save or sign in, and the choices you have.",
    updated: "November 2026",
    intro:
      "This policy explains what information Top News Kenya handles when you use this site, and what you can do about it.",
    sections: [
      {
        heading: "What we collect",
        body: [
          "If you create an account, we store your name, email address and a securely hashed password so you can sign in.",
          "Your saved reading list is kept in your own browser's local storage, not on our servers. Clearing your browser data removes it.",
          "Our servers record standard technical logs — the page requested, the time, and coarse device information — to keep the site working and secure."
        ]
      },
      {
        heading: "Cookies",
        body: [
          "We set a session cookie when you sign in so the site knows who you are on your next request. We do not use it for advertising.",
          "You can block or delete cookies in your browser, though sign-in will stop working."
        ]
      },
      {
        heading: "Third-party content",
        body: [
          "Some images and headlines come from partner newsrooms and wire services, and fonts and icons come from public content networks. Those providers may see your IP address when your browser loads their files."
        ]
      },
      {
        heading: "How we use information",
        body: [
          "Account details are used to run your account and secure the site. We do not sell personal information.",
          "We may email you about your account or, if you subscribed, the Morning Briefing."
        ]
      },
      {
        heading: "Your choices",
        body: [
          "You can ask us to correct or delete your account details with the privacy request form on this page. Deleting an account removes your sign-in record."
        ]
      },
      {
        heading: "Children",
        body: [
          "Accounts are intended for readers aged 18 and over. If a younger reader has created an account, send a privacy request with the form on this page and we will remove it."
        ]
      }
    ]
  },

  terms: {
    path: "/terms",
    title: "Terms of Service",
    description:
      "The terms that apply when you read, save or sign in to Top News Kenya.",
    updated: "November 2026",
    intro:
      "By using this site you agree to these terms. If you do not agree with them, please do not use the site.",
    sections: [
      {
        heading: "Using this site",
        body: [
          "You may read, link to and quote from our stories for personal or news use, with clear attribution and a link back to the original.",
          "You may not republish substantial parts of our content, resell it, or present it as your own."
        ]
      },
      {
        heading: "Our content",
        body: [
          "Stories, photographs, graphics and the Top News Kenya name and marks belong to us or to the partner that supplied them, and are protected by copyright.",
          "Wire headlines remain the work of the newsroom that published them and are credited on each story."
        ]
      },
      {
        heading: "Your account",
        body: [
          "Keep your password private and tell us if you believe your account has been accessed without permission. You are responsible for activity under your account.",
          "We may suspend or close an account that is used to abuse the site or other readers."
        ]
      },
      {
        heading: "Acceptable use",
        body: [
          "Do not attempt to break, overload or gain unauthorised access to the site or its data, and do not scrape it at a rate that disrupts service."
        ]
      },
      {
        heading: "Third-party links",
        body: [
          "Stories may link to other websites. We are not responsible for their content or their privacy practices."
        ]
      },
      {
        heading: "Disclaimer",
        body: [
          "We work to keep reporting accurate, but the site is provided as is. Nothing published here is legal, financial or medical advice, and you should not rely on it as such."
        ]
      },
      {
        heading: "Changes",
        body: [
          "We may update these terms as the site changes. The date at the top of this page shows when it was last revised."
        ]
      }
    ]
  }
};

export function getSitePage(slug) {
  return SITE_PAGES[slug] || null;
}

export function pageMetadata(slug) {
  const page = SITE_PAGES[slug];
  if (!page) return {};
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: {
      type: "website",
      title: `${page.title} | ${SITE_NAME}`,
      description: page.description,
      url: page.path
    },
    twitter: { card: "summary", title: page.title, description: page.description }
  };
}
