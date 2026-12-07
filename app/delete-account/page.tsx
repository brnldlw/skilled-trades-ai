export const metadata = {
  title: "Delete Your Account — My HVAC/R Tool",
  description: "How to delete your My HVAC/R Tool account and data.",
};

const orange = "#f97316";
const p = { marginBottom: 12, color: "#cbd5e1" } as React.CSSProperties;
const h2 = { fontSize: 17, fontWeight: 800, color: "#f8fafc", marginTop: 28, marginBottom: 10 } as React.CSSProperties;
const li = { marginBottom: 6 } as React.CSSProperties;
const a = { color: orange, textDecoration: "none" } as React.CSSProperties;

// Public page (no login) required by Google Play's account-deletion policy.
export default function DeleteAccountPage() {
  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0c1a2e 0%, #0f2440 50%, #0c1a2e 100%)", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", color: "#cbd5e1", padding: "0 0 64px" }}>
      <div style={{ textAlign: "center", padding: "40px 16px 24px" }}>
        <a href="/" style={{ fontSize: 28, fontWeight: 800, letterSpacing: 3, color: orange, textDecoration: "none", fontFamily: "system-ui" }}>MY HVAC/R TOOL</a>
      </div>
      <div style={{ maxWidth: 760, margin: "0 auto", padding: "0 20px" }}>
        <div style={{ background: "rgba(15,36,64,0.8)", border: "1px solid rgba(249,115,22,0.15)", borderRadius: 16, padding: "36px 32px", boxShadow: "0 24px 64px rgba(0,0,0,0.3)", lineHeight: 1.7, fontSize: 14.5 }}>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: "#f8fafc", marginBottom: 6 }}>Delete your account</h1>
          <p style={p}>This page explains how to delete your My HVAC/R Tool account (developer: Brian Ludlow) and what happens to your data.</p>

          <h2 style={h2}>Option 1 — In the app (fastest)</h2>
          <ol style={{ margin: "0 0 12px 0", paddingLeft: 20 }}>
            <li style={li}>Sign in to the app, or to <a href="https://app.myhvacrtool.com" style={a}>app.myhvacrtool.com</a>.</li>
            <li style={li}>Open the menu (☰ at the top left).</li>
            <li style={li}>Tap <strong style={{ color: "#f8fafc" }}>Delete account</strong> and confirm.</li>
          </ol>
          <p style={p}>Your account is deleted right away and any active subscription is cancelled.</p>

          <h2 style={h2}>Option 2 — By email</h2>
          <p style={p}>
            If you can&rsquo;t sign in, email <a href="mailto:support@myhvacrtool.com?subject=Delete%20my%20account" style={a}>support@myhvacrtool.com</a> from
            the email address on your account with the subject &ldquo;Delete my account.&rdquo; We&rsquo;ll confirm and delete it within 7 days.
          </p>

          <h2 style={h2}>What gets deleted</h2>
          <ul style={{ margin: "0 0 12px 0", paddingLeft: 20 }}>
            <li style={li}>Your login and profile (name, email)</li>
            <li style={li}>Your personal saved units, job records, readings and notes</li>
            <li style={li}>Photos and PM forms you uploaded</li>
            <li style={li}>Your refrigerant log, AI usage records and AI data-sharing setting</li>
            <li style={li}>Your membership in any company account</li>
          </ul>

          <h2 style={h2}>What may be kept, and for how long</h2>
          <ul style={{ margin: "0 0 12px 0", paddingLeft: 20 }}>
            <li style={li}>Payment and invoice records held by our payment processor (Stripe), as required for tax and accounting law.</li>
            <li style={li}>Units and job records saved to a <strong style={{ color: "#f8fafc" }}>company</strong> account belong to that company and stay with it. Ask your company admin to remove them.</li>
            <li style={li}>Copies in encrypted database backups, which are overwritten within 30 days.</li>
          </ul>

          <h2 style={h2}>Delete some data without closing your account</h2>
          <p style={p}>You can delete individual units and job records in the app at any time. You can also turn off AI data sharing from the menu (&ldquo;AI data sharing&rdquo;).
            For anything else, email <a href="mailto:support@myhvacrtool.com" style={a}>support@myhvacrtool.com</a>.</p>

          <p style={{ ...p, marginTop: 24 }}>See our <a href="/privacy" style={a}>Privacy Policy</a> for more.</p>
        </div>
      </div>
    </div>
  );
}
