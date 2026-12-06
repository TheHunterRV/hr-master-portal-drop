export function PolicyLinks() {
  return (
    <nav aria-label="Portal policies" className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
      <a className="underline underline-offset-4" href="/terms">Terms of Service</a>
      <a className="underline underline-offset-4" href="/privacy">Privacy Policy</a>
    </nav>
  );
}

export function PolicyPage({ privacy }: { privacy: boolean }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <a className="text-sm underline underline-offset-4" href="/">Back to the portal</a>
      <article className="mt-6 space-y-5 border border-slate-200 bg-white p-6 sm:p-10">
        <h1 className="font-serif text-3xl">{privacy ? 'Privacy Policy' : 'Terms of Service'}</h1>
        <p className="text-sm font-bold text-indigo-700">Draft for workspace owner review</p>
        {privacy ? (
          <>
            <p>The portal processes account details and may store employee profiles, attendance, leave, payroll, and candidate records in the workspace database.</p>
            <p>Google sign-in uses Firebase Authentication. When Gemini features are used, chat input or candidate résumé text and job descriptions can be sent to Google for processing.</p>
            <p>For questions about access, correction, deletion, or retention, contact your organization’s workspace administrator.</p>
          </>
        ) : (
          <>
            <p>Use the workspace for authorized HR activities. Access, enter, and share employee or applicant information only as permitted by your organization.</p>
            <p>Keep your credentials private. Use fictional records when evaluating the portal or sharing a demonstration.</p>
            <p>Review automated candidate assessments before using them in any hiring decision. Contact your workspace administrator for access or account support.</p>
          </>
        )}
        <PolicyLinks />
      </article>
    </main>
  );
}
