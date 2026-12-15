import { FlowLayout } from '@/components/layout'
import { Card } from '@/components/ui/primitives'

// Plain-language starting point for the pilot. Needs review by a lawyer before public launch.
const DOCS = {
  terms: {
    title: 'Terms of Use',
    updated: 'Last updated: 7 December 2026',
    sections: [
      ['What Growth Pilot is', 'Growth Pilot is an AI marketing service for small businesses. From a short description of your business, your logo and your product photos, it makes ads, posters, carousels, reels, captions and a monthly plan, can run Instagram and Facebook ads on your own Meta ad account, and keeps the people who enquire in one list of leads. It helps you get enquiries; it does not guarantee sales or income.'],
      ['Your account', 'You sign in with your mobile number and a one-time code. Keep your phone secure. One account is for one business. The details you give about your business must be true, and you must have the right to use the logo and photos you add.'],
      ['Running your ads on Meta', 'If you connect your Meta account (Facebook and Instagram), you choose the ad account and Page, set a monthly ad limit and choose how approvals work. You then allow Growth Pilot, meaning the app, its AI ad manager and the Growth Pilot team, to create, change, pause and report on ads in that ad account. Growth Pilot never plans ad spend above your monthly limit. With "ask me first", no new ad starts and no budget goes up without your approval. If autopilot is offered and you choose it, Growth Pilot may start ads and raise budgets within your limit and tells you each time. Every action is shown in the activity list in the app.'],
      ['Ad money', 'Ad money is paid by you directly to Meta from your own ad account, with your own card or UPI. Growth Pilot never receives, holds or pays your ad money, and our subscription does not include it. Meta may add GST to it, which your monthly limit in the app does not count. Meta reviews every ad and may reject or stop ads under its own policies; Meta\'s terms apply to your ads and your ad account.'],
      ['Stopping and disconnecting', 'You can pause or stop any ad, stop all ads at once, change your limit or approvals, or disconnect your Meta account at any time in the app. You can also remove Growth Pilot\'s access in your Meta settings. After you disconnect, we no longer see or change your ads.'],
      ['Plans and payments', 'The first 7 days are a free trial: no payment and no card. After it, Growth or Growth Pro is a subscription, monthly or yearly, paid by UPI autopay or card mandate, and it renews automatically at the end of each period until you cancel. Each plan includes a number of AI ads and AI creatives a month, shown on the Plans page; unused ones do not carry over. Extra credits and Business Packs are one-time payments, and credits do not expire. Prices are shown in Indian Rupees and include applicable taxes unless stated otherwise. A launch price, if offered to you, stays the same while your subscription keeps renewing.'],
      ['Cancelling and refunds', 'You can cancel at any time in My Business, in one tap. It then stops renewing, and you keep access until the end of the period you have already paid for. If you are not happy, request a refund in the app within 7 days of payment; approved refunds go back to the original payment method, usually within 5 to 7 working days. Ad money paid to Meta is not part of our refund, because it never comes to us. After the trial or a plan ends, your data is kept and new work is locked until you subscribe.'],
      ['AI work and what you publish', 'AI-written words and pictures can contain mistakes. Check prices, sizes, dates, offers and claims before you post, send or approve anything. The AI never adds prices or discounts on its own. You are responsible for what you publish and for the ads you approve or allow on autopilot.'],
      ['Your leads', 'The customers who enquire through your ads, your enquiry page or that you add yourself are your customers. You decide how to contact them and must do so lawfully. We keep their details for you and use them only to run Growth Pilot for you.'],
      ['Fair use', 'Monthly allowances and daily limits apply to AI work. Do not use the service for anything unlawful, misleading or harmful, including ads that break Meta\'s advertising policies.'],
      ['Changes and contact', 'We may update these terms; we will tell you in the app about important changes. For questions, use Send feedback in the app.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated: 7 December 2026',
    sections: [
      ['What we collect', 'Your name, mobile number and language; your business details (description, category, products, city, WhatsApp number); your logo and the product photos you upload; the ads, posts and plans you make; your leads; payment status (we never see your card or UPI PIN); and, if you connect Meta, the ad account and Page you choose and your ads\' results.'],
      ['Why we use it', 'To make your marketing, run and report on your ads, keep your leads and follow-ups, show your weekly results, and improve the product. We use your consent, given at sign-up and again when you connect Meta, as the basis under India\'s Digital Personal Data Protection Act, 2023.'],
      ['Your Meta connection', 'When you connect Meta, we receive an access key for the ad account and Page you pick. It is stored encrypted and used only to create, change, pause and report on your ads as you allowed. We read your ads\' spend, reach, WhatsApp chats and Meta\'s review status to show them to you. You can disconnect at any time in the app or in your Meta settings.'],
      ['Who can see your account', 'The app and its AI ad manager work on your data automatically. If you connect Meta, members of the Growth Pilot team can also see and manage your ads, limit and activity to run your ads for you. Every action by the AI or the team is recorded in your activity list.'],
      ['AI processing', 'To write and plan your marketing, your business details, the words you type or speak, and when needed your product photos are sent to our AI providers. They process them for us and do not use them to train their models. For AI poster backgrounds we send only a style (for example "festive lights"), never your photos, name or business details.'],
      ['Your customers\' details', 'People who enquire through your enquiry page give their name, WhatsApp number and question, which become a lead in your account. We hold these for you, as your service provider, and do not contact your customers or use their details for anything else. When someone taps a tracked WhatsApp link, we count the tap; we do not record who tapped it.'],
      ['Sharing', 'We do not sell your data. We share it only with service providers that run the app for us (hosting, SMS, payments, AI) under contract, and with Meta only what is needed to run the ads you allow.'],
      ['Your rights', 'You can see and edit your business details, photos and leads in the app, withdraw consent, disconnect Meta, and delete your account at any time from My Business. Deletion removes your profile, photos, ads, leads and saved content; payment records are kept, without your name, as the law requires.'],
      ['Security and storage', 'Data is stored on servers in India with encryption in transit. Sign-in codes are stored only as secure hashes and Meta access keys are stored encrypted.'],
      ['Contact', 'For privacy questions or complaints, use Send feedback in the app. We reply within 7 working days.'],
    ],
  },
}

export default function Legal({ doc }: { doc: keyof typeof DOCS }) {
  const d = DOCS[doc]
  return (
    <FlowLayout>
      <Card className="p-6 sm:p-10" lang="en">
        <h1 className="text-3xl font-extrabold">{d.title}</h1>
        <p className="mt-1 text-sm text-muted">{d.updated}</p>
        <div className="mt-8 space-y-6">
          {d.sections.map(([h, b]) => (
            <section key={h}>
              <h2 className="text-lg font-bold">{h}</h2>
              <p className="mt-1.5 text-fg/85">{b}</p>
            </section>
          ))}
        </div>
      </Card>
    </FlowLayout>
  )
}
