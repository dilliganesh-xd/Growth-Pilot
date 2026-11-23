import { FlowLayout } from '@/components/layout'
import { Card } from '@/components/ui/primitives'

// Plain-language starting point for the pilot. Needs review by a lawyer before public launch.
const DOCS = {
  terms: {
    title: 'Terms of Use',
    updated: 'Last updated: 26 October 2026',
    sections: [
      ['What Growth Pilot is', 'Growth Pilot is a coaching app for small business owners. It gives a business profile with AI recommendations, a daily learning plan, AI studios for posters, videos and marketing, and AI-written drafts. You learn and do the work yourself; we do not run your marketing for you. It is guidance, not a guarantee of sales or income.'],
      ['Your account', 'You sign in with your mobile number and a one-time code. Keep your phone secure. One account is for one business owner.'],
      ['Paid plans', 'The first 7 days are a free trial: no payment and no card. After it, Growth or Growth Pro is a subscription: monthly or yearly, paid by UPI autopay or card mandate, and it renews automatically at the end of each period until you cancel. Your bank or UPI app tells you before each automatic payment. Prices are shown in Indian Rupees and include applicable taxes unless stated otherwise.'],
      ['Plan changes and one-time buys', 'Growth Pro is a higher subscription with more AI help, 75 AI poster backgrounds a month and every Business Pack. If you switch plans, the new plan starts when the period you have paid for ends, so you never pay twice for the same days. A launch price, if offered to you, stays the same for as long as your subscription keeps renewing. Business Packs and extra AI backgrounds are one-time payments: packs stay yours, and extra backgrounds do not expire. The monthly AI background allowance resets on the 1st and unused ones do not carry over.'],
      ['Cancelling', 'You can cancel Growth at any time in My Business, in one tap. It then stops renewing, and you keep access until the end of the period you have already paid for. You can also cancel the mandate in your UPI app.'],
      ['7-day money-back promise', 'If you are not happy, request a refund in the app within 7 days of payment. Approved refunds go back to the original payment method, usually within 5 to 7 working days.'],
      ['AI drafts', 'AI-written text can contain mistakes. Check prices, sizes, dates and claims before you post or send anything. You are responsible for what you publish.'],
      ['Fair use', 'Daily limits apply to coach questions and AI drafts. Do not use the service for anything unlawful, misleading or harmful.'],
      ['Changes and contact', 'We may update these terms; we will tell you in the app about important changes. For questions, use Help & support in the app.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated: 26 October 2026',
    sections: [
      ['What we collect', 'Your name, mobile number, language, your answers about your business, your score, lessons and challenge progress, messages with the coach, content you save, and payment status (we never see your card or UPI PIN).'],
      ['Why we use it', 'Only to coach you: to score your business, personalise your plan, write drafts for you, and improve the product. We use your consent, given at sign-up, as the basis under India\'s Digital Personal Data Protection Act, 2023.'],
      ['AI processing', 'To write answers and drafts, parts of your business profile, your messages and any product photo you add are sent to our AI provider. They process it for us and do not use it to train their models. We do not keep the photos you add for AI drafts; posts you make with the post maker stay on your phone.'],
      ['AI backgrounds', 'For AI poster backgrounds we send our image provider only a style (for example "festive lights"), never your photos, name or business details. The words on your poster and your product photo are added on your phone.'],
      ['Sharing', 'We do not sell your data. We share it only with service providers that run the app for us (hosting, SMS, payments, AI), under contract.'],
      ['Your rights', 'You can see and edit what the coach remembers in My Business, withdraw consent, and delete your account at any time from My Business. Deletion removes your profile, answers, chats and saved content; payment records are kept, without your name, as the law requires.'],
      ['Security and storage', 'Data is stored on servers in India with encryption in transit. Sign-in codes are stored only as secure hashes.'],
      ['Contact', 'For privacy questions or complaints, use Help & support in the app. We reply within 7 working days.'],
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
