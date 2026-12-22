import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy | Free Plate Check",
  description:
    "How Free Plate Check handles your data. We don't store registration numbers or track which vehicles you look up. Read our full privacy policy.",
  alternates: {
    canonical: "https://www.freeplatecheck.co.uk/privacy",
  },
  openGraph: {
    title: "Privacy Policy | Free Plate Check",
    description:
      "How Free Plate Check handles your data. We don't store registration numbers or track which vehicles you look up.",
    url: "https://www.freeplatecheck.co.uk/privacy",
    siteName: "Free Plate Check",
    type: "website",
    images: [
      {
        url: "https://www.freeplatecheck.co.uk/og-image.png",
        width: 1200,
        height: 630,
        alt: "Free Plate Check — Privacy Policy",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Privacy Policy | Free Plate Check",
    description:
      "How Free Plate Check handles your data. We don't store registration numbers or track which vehicles you look up.",
    images: ["https://www.freeplatecheck.co.uk/og-image.png"],
  },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <div className="bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800">
        <div className="max-w-3xl mx-auto px-4 py-6">
          <Link href="/" className="text-blue-400 hover:text-blue-300 text-sm mb-4 inline-block">
            ← Back to Free Plate Check
          </Link>
          <h1 className="text-3xl font-bold text-slate-100">Privacy Policy</h1>
          <p className="text-sm text-slate-400 mt-2">Last Updated: December 2026</p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="prose prose-invert max-w-none space-y-8 text-slate-300">
          
          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">1. Introduction</h2>
            <p>
              Free Plate Check (&#34;we,&#34; &#34;us,&#34; &#34;our&#34;) is committed to protecting your privacy. We believe in a <strong>privacy-first approach</strong> and 
              collect only the minimal data necessary to provide our Service.
            </p>
            <p>
              This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our website and Service. 
              The key principle: <strong>we don&#39;t store information about which vehicles you look up, and we don&#39;t sell your data.</strong>
            </p>
            <p>
              Please read this Privacy Policy carefully. If you do not agree with our policies and practices, please do not use our Service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">2. What Information We Collect</h2>
            
            <h3 className="text-lg font-semibold text-slate-100 mt-6 mb-3">Vehicle Registration Numbers</h3>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li><strong>How:</strong> You voluntarily enter a UK vehicle registration number</li>
              <li><strong>What we do:</strong> We send it to the DVLA API to retrieve vehicle information</li>
              <li><strong>Storage:</strong> We do NOT store registration numbers</li>
              <li><strong>Hashing:</strong> Registration numbers are hashed (encrypted) for immediate session use only, then deleted</li>
            </ul>

            <h3 className="text-lg font-semibold text-slate-100 mt-6 mb-3">Automatically Collected Information</h3>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li><strong>Cookies & Analytics:</strong> We use Google Analytics to understand how you use Free Plate Check (anonymized data only)</li>
              <li><strong>IP Address:</strong> Automatically collected through standard web server logs, not stored long-term</li>
              <li><strong>Device Information:</strong> Browser type, device type, operating system (not linked to identity)</li>
              <li><strong>Page Interactions:</strong> Which features you use, time spent on pages (anonymized)</li>
            </ul>

            <h3 className="text-lg font-semibold text-slate-100 mt-6 mb-3">Information You Voluntarily Provide</h3>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li><strong>Email:</strong> If you sign up for MOT reminders, general updates, or contact us</li>
              <li><strong>Feedback:</strong> If you contact us with feedback or questions</li>
              <li><strong>No payment data:</strong> Free Plate Check is free and doesn&#39;t process payments</li>
            </ul>

            <h3 className="text-lg font-semibold text-slate-100 mt-6 mb-3">MOT Reminder Service</h3>
            <p className="mb-3">
              If you opt in to MOT reminders, we collect and store additional information to deliver the service:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li><strong>Email address:</strong> To send you reminder emails</li>
              <li><strong>Vehicle registration number:</strong> To identify the vehicle and check its MOT expiry</li>
              <li><strong>Vehicle make and model:</strong> To personalise your reminder emails</li>
              <li><strong>MOT expiry date:</strong> To time your reminders correctly</li>
              <li><strong>Unsubscribe token:</strong> A random identifier (UUID) used to manage your subscription — not linked to your identity</li>
            </ul>
            <p className="mt-3">
              We use your email address solely to send these reminders. We do not use it for marketing, newsletters or
              promotional content, and we never share it with third parties.
            </p>
            <p className="mt-3">
              <strong>No-email option:</strong> If you instead choose &ldquo;Add to calendar&rdquo;, we collect and store
              <strong> nothing at all</strong> — the reminder is created directly in your own calendar on your device.
            </p>
            <p className="mt-3 bg-slate-900 border-l-4 border-amber-500 p-4 rounded">
              <strong>Important distinction:</strong> The MOT reminder service is separate from the vehicle lookup.
              When you look up a vehicle, we do NOT store the registration number.
              When you sign up for a reminder, we DO store the registration number because it&#39;s necessary to send you timed reminders.
              This data is only used for delivering reminders and is never shared for marketing purposes.
            </p>

            <h3 className="text-lg font-semibold text-slate-100 mt-6 mb-3">Saved Cars and Alerts</h3>
            <p className="mb-3">
              If you save a car and switch on alerts (MOT due, tax due, a new recall, or a monthly value check), we store
              the same information as for an MOT reminder &mdash; your email address, the registration number, the make and
              model, the MOT expiry and tax due dates &mdash; plus what you told us about the car (selling, keeping or
              thinking about it; asking for the monthly value check is recorded as thinking about it), which only
              decides whether you get the value check. Alerts come by email, or by
              notification if you choose that on a device that supports it (in which case we store the notification
              address your browser gives us instead of an email).
            </p>
            <p className="mb-3">
              Every alert carries a &ldquo;stop alerts&rdquo; link. Stopping marks the car inactive, and inactive records are
              deleted after 12 months. Saving a car to &ldquo;My Cars&rdquo; without alerts stores nothing on our servers
              &mdash; the list lives only in your browser.
            </p>

            <p className="mt-4 bg-slate-900 border-l-4 border-blue-500 p-4 rounded">
              <strong>Privacy-First Approach:</strong> We collect only what&#39;s necessary to provide the Service.
              Vehicle lookups are anonymous — we do not store which vehicles you look up. MOT reminder data is stored only
              because the service requires it, and you can unsubscribe at any time.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">3. How We Use Your Information</h2>
            <p>We use collected information for:</p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>✅ <strong>Service provision</strong> - To provide vehicle lookup functionality</li>
              <li>✅ <strong>Improvement</strong> - To understand how users interact with Free Plate Check</li>
              <li>✅ <strong>Analytics</strong> - To track usage patterns and optimize the service</li>
              <li>✅ <strong>MOT reminders</strong> - To send you email reminders before your MOT expires (if you opted in)</li>
              <li>✅ <strong>Communication</strong> - To respond to inquiries or send updates (if opted in)</li>
              <li>✅ <strong>Legal compliance</strong> - To comply with GDPR, FCA, or other legal requirements</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">4. Legal Basis for Processing</h2>
            <p>We process your information under:</p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li><strong>Consent</strong> - You agree by using the Service</li>
              <li><strong>Explicit Consent</strong> - When you sign up for MOT reminders, you explicitly consent to us storing your email and vehicle details for that purpose</li>
              <li><strong>Legitimate Interest</strong> - To improve and maintain the Service</li>
              <li><strong>Legal Obligation</strong> - To comply with applicable laws</li>
              <li><strong>Contract</strong> - To provide the Service you&#39;ve requested</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">5. Data Retention</h2>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li><strong>Registration Numbers (lookups):</strong> Never stored — hashed for session use, immediately deleted</li>
              <li><strong>MOT Reminder Data:</strong> Your email, vehicle registration, make/model, and MOT expiry date are retained while your reminder is active. If you unsubscribe, the record is marked inactive and no further emails are sent. You can request full deletion at any time</li>
              <li><strong>Server Logs:</strong> Retained for 7-30 days for security purposes</li>
              <li><strong>Analytics Data:</strong> Retained by Google Analytics for up to 26 months (anonymized)</li>
              <li><strong>Email Signup Data:</strong> Retained until you unsubscribe or request deletion</li>
              <li><strong>Feedback/Messages:</strong> Retained until you request deletion</li>
              <li><strong>Cookies:</strong> Retained per cookie policy (typically 1-2 years)</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">6. Data Sharing</h2>
            <p>We do NOT sell or rent your personal information.</p>
            <p className="mt-4"><strong>We MAY share data with:</strong></p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li><strong>DVLA</strong> - To retrieve vehicle information (their API)</li>
              <li><strong>Resend</strong> - Our email delivery provider, used to send MOT reminder emails. Resend processes your email address on our behalf</li>
              <li><strong>Analytics providers</strong> - Google Analytics (anonymized data)</li>
              <li><strong>Service providers</strong> - Hosting providers</li>
              <li><strong>Legal authorities</strong> - If required by law</li>
            </ul>
            <p className="mt-4">
              <strong>Affiliate links in emails:</strong> MOT reminder emails contain links to partner services (such as BookMyGarage)
              that help you book an MOT. These are affiliate links — we may earn a commission at no cost to you.
              Clicking these links takes you to third-party sites with their own privacy policies.
            </p>
            <p className="mt-4"><strong>We do NOT sell your personal data to:</strong></p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>Advertisers or marketing companies (our blog and guide pages show Google ads, which use cookies — see section 10 — but we never sell your personal information)</li>
              <li>Insurance or finance companies</li>
              <li>Any third parties without your consent</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">7. Third-Party Links</h2>
            <p>
              Free Plate Check contains links to third-party websites, including partners such as carVertical,
              BookMyGarage, ClickMechanic, Warrantywise, We Buy Any Car and Confused.com.
              These third parties have their own privacy policies. We are not responsible for their privacy practices.
            </p>
            <p className="mt-4">
              <strong>Affiliate Disclosure:</strong> We earn commissions from these links. Clicks on them pass through an
              affiliate network (Awin, Everflow or Rakuten Advertising), which records that you came from us and may set
              its own cookies to do so. The networks and the third parties may collect their own information about you.
              When you click a partner link you leave Free Plate Check, and the affiliate network or the partner may
              set its own cookies on its own site. We do not set those cookies, and they are governed by that
              network&apos;s and partner&apos;s own privacy and cookie policies.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">8. International Data Transfers</h2>
            <p>
              Free Plate Check operates in the UK. If you access from outside the UK, your data may be transferred to and processed in the UK, 
              which may have different data protection laws than your home country.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">9. Your Rights</h2>
            <p className="mb-4">
              Under GDPR, you have the right to request information about personal data we hold about you.
            </p>

            <h3 className="text-lg font-semibold text-slate-100 mt-6 mb-3">Important: Limited Identifiable Data</h3>
            <p className="mb-3"><strong>We do NOT store:</strong></p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>❌ Registration numbers (hashed for session use only, then deleted)</li>
              <li>❌ Long-term IP addresses</li>
              <li>❌ Identifiable location data</li>
              <li>❌ Personal payment information</li>
            </ul>

            <p className="mt-4 mb-3"><strong>We MAY hold (only if you opted in or contacted us):</strong></p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>✅ Email address (if you signed up for updates or MOT reminders)</li>
              <li>✅ MOT reminder data: vehicle registration, make/model, and MOT expiry date (if you signed up for reminders)</li>
              <li>✅ Feedback or inquiry messages</li>
              <li>✅ Brief server logs (temporary, not linked to identity)</li>
            </ul>

            <h3 className="text-lg font-semibold text-slate-100 mt-6 mb-3">Your GDPR Rights</h3>
            <p>If you&#39;ve provided data to us (email signup, feedback, contact):</p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>✅ <strong>Access</strong> - Request a copy of data we hold about you</li>
              <li>✅ <strong>Correction</strong> - Request we correct inaccurate data</li>
              <li>✅ <strong>Deletion</strong> - Request we delete your data (&#34;Right to be Forgotten&#34;)</li>
              <li>✅ <strong>Restriction</strong> - Request we limit how we use your data</li>
              <li>✅ <strong>Portability</strong> - Request your data in a portable format</li>
              <li>✅ <strong>Withdraw Consent</strong> - Opt out of email updates or analytics</li>
            </ul>

            <h3 className="text-lg font-semibold text-slate-100 mt-6 mb-3">Our Response to Data Requests</h3>
            <p>
              If you request your data, we will provide any email address associated with your account,
              any MOT reminder records linked to your email, copies of any feedback or messages you&#39;ve sent us,
              and confirmation that vehicle lookups do not store registration numbers or analytics data linked to your identity.
            </p>

            <h3 className="text-lg font-semibold text-slate-100 mt-6 mb-3">MOT Reminder Unsubscribe</h3>
            <p>
              Every MOT reminder email contains a one-click unsubscribe link. Clicking it immediately stops future
              reminders for that vehicle. You can also contact us to request full deletion of your reminder data.
            </p>

            <p className="mt-4">
              <strong>To exercise these rights, contact us:</strong>{" "}
              <a href="/contact" className="text-blue-400 hover:text-blue-300 underline">
                via our contact form
              </a>
              .
            </p>
            <p className="mt-2">
              We will respond to all valid requests within 30 days as required by GDPR.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">10. Cookies</h2>
            <p>We use cookies for:</p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li><strong>Essential:</strong> To make the website function</li>
              <li><strong>Analytics:</strong> To understand user behavior (Google Analytics)</li>
              <li><strong>Preferences:</strong> To remember your settings</li>
              <li><strong>Advertising:</strong> On our blog and guide pages only (never the vehicle-check tool), Google AdSense and its partners use cookies to serve, personalise and measure ads</li>
            </ul>
            <p className="mt-4"><strong>Advertising:</strong> We show Google AdSense ads on our blog and guide pages — never on the vehicle-check tool itself. Google and its partners may set cookies to serve, personalise and measure these ads. If you are in the UK, EEA or Switzerland we ask for your consent before any personalised ads are shown, via a consent banner, and you can change or withdraw that choice at any time. You can also review and opt out of personalised advertising in your{" "}
              <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300 underline underline-offset-2">Google Ad Settings</a>, and read how Google uses data from sites that use its services{" "}
              <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300 underline underline-offset-2">here</a>.
            </p>
            <p className="mt-4"><strong>How to manage cookies:</strong></p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>Most browsers allow you to refuse cookies or alert you when cookies are sent</li>
              <li>You can delete cookies at any time</li>
              <li>Disabling cookies may affect Service functionality</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">11. Security</h2>
            <p>We implement appropriate technical and organizational measures to protect your data:</p>
            <ul className="list-disc list-inside space-y-2 ml-2">
              <li>HTTPS encryption for all data in transit</li>
              <li>Secure API connections to DVLA</li>
              <li>Regular security assessments</li>
              <li>Limited data retention</li>
            </ul>
            <p className="mt-4 text-slate-400">
              <strong>However:</strong> No security system is 100% secure. We cannot guarantee absolute security.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">12. Children&#39;s Privacy</h2>
            <p>
              Free Plate Check is not directed to children under 18. We do not knowingly collect data from children. 
              If we become aware a child has used the Service, we will delete their data promptly.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">13. Do Not Track</h2>
            <p>
              Some browsers have &#34;Do Not Track&#34; features. We currently do not respond to Do Not Track signals, 
              but you can opt out of analytics through your browser settings.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">14. Changes to This Privacy Policy</h2>
            <p>
              We may update this Privacy Policy periodically. We will notify you of significant changes via email or on the website. 
              Your continued use after changes constitutes acceptance.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">15. Contact Information</h2>
            <p>
              For questions about this Privacy Policy,{" "}
              <a href="/contact" className="text-blue-400 hover:text-blue-300 underline">
                use our contact form
              </a>{" "}
              at www.freeplatecheck.co.uk/contact.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-slate-100 mb-4">16. Complaint Rights</h2>
            <p>
              You have the right to lodge a complaint with the UK Information Commissioner&#39;s Office (ICO):
            </p>
            <ul className="ml-2">
              <li><strong>Website:</strong> www.ico.org.uk</li>
              <li><strong>Phone:</strong> 0303 123 1113</li>
            </ul>
          </section>

          <section className="bg-slate-900 border border-slate-800 rounded-lg p-6 mt-12">
            <p className="text-slate-300">
              <strong>By using Free Plate Check, you acknowledge that you have read and understood this Privacy Policy.</strong>
            </p>
          </section>

        </div>
      </div>

      {/* Footer */}
    </div>
  );
}