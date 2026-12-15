"""Research Lab Hub page: advertises Dr. Okolie's free, open-source lab-management app to other researchers.

All facts come from the app's own site (https://okolielab-hub.netlify.app) and its GitHub README.
Screenshots in img/labhub-*.jpg are the app's own screenshots, which use made-up sample data.
"""

APP = "https://okolielab-hub.netlify.app"
GH = "https://github.com/judebebo32/research-lab-hub"

PROBLEMS = [
    ("Paper-based protocols", "Procedures lived in lab notebooks, printouts and scattered files: hard to find, hard to update and impossible to review consistently. When a student graduated, much of how an experiment was actually done went with them."),
    ("Incomplete or missing data", "Concentrations, volumes, reagent lots and the small changes made on the day were often left unrecorded, so results were hard to reproduce and troubleshooting meant guesswork."),
    ("Unclear expectations for students", "Without a shared standard for a complete protocol, or for when work should be reviewed, students and the PI weren't always on the same page."),
    ("Documentation for tenure &amp; promotion", "Every review cycle meant rebuilding a record of papers, grants, teaching and mentoring from memory and old emails."),
]

FEATURES = [
    ("🧪", "Protocols with PI review", "Students draft protocols in a rich editor, pasting photos, videos and tables from Excel. The PI approves or requests changes before anything reaches the lab library, and every version is kept."),
    ("✅", "Complete by design", "Every protocol has the same sections (objective, materials, equipment, procedure, safety, notes), so nothing important gets skipped."),
    ("📦", "Shared lab inventory", "Reagents, consumables and equipment with one-tap usage logging, low-stock and expiry alerts, and a full history of who used what, linked to the experiment."),
    ("📈", "Automatic activity tracking", "Every protocol, review and inventory change is logged, so PIs can see each member's progress at a glance."),
    ("🎓", "Private tenure &amp; promotion record", "Faculty log publications, grants, teaching, mentoring and service. An AI assistant turns a CV into structured entries, and a dossier view is ready to print."),
    ("📁", "Private student folders", "Each student gets a folder for results, raw data and notes that only they, the PI and lab admins can open, copied to the PI's Google Drive every week."),
    ("💬", "Lab chat and announcements", "A group chat for the whole lab, project channels, private direct messages, and announcements that also go out by email."),
    ("🏛️", "Many labs, one platform", "Professors request a lab space and invite their own students. Labs are isolated from each other, and co-advised students can switch between labs."),
    ("🔒", "Privacy &amp; backups", "Server-side access checks, private files, full data export, automatic Google Drive backup, and one-click lab or account deletion."),
]

SHOTS = [
    ("labhub-dashboard.jpg", "Dashboard: protocol status, inventory alerts and recent activity"),
    ("labhub-review.jpg", "PI review, discussion and version history on a protocol"),
    ("labhub-editor.jpg", "Rich protocol editor with tables, photos, videos and formatting"),
    ("labhub-inventory.jpg", "Inventory with usage logging, stock status and expiry alerts"),
]

STYLE = """<style>
.hub-hero{background:#173F35;color:#E6EFEA}
.hub-hero .wrap{display:grid;grid-template-columns:1fr 1.1fr;gap:48px;align-items:center;padding-top:64px;padding-bottom:64px}
.hub-hero h1{color:#fff;font-size:clamp(34px,4.6vw,54px);margin:10px 0 16px}
.hub-hero p{color:#CFE0D8;font-size:18px}
.hub-hero .tag{color:#F2B279}
.hub-hero img{width:100%;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.35)}
.hub-hero .btn{background:#fff;color:#173F35;border-color:#fff}
.hub-hero .btn.pri{background:var(--orange);color:#fff;border-color:var(--orange)}
.hub-badges{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 26px}
.hub-badges span{border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700}
.hub-problems{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-top:24px}
.hub-problems div{background:#fff;border:1px solid var(--line);border-left:4px solid var(--orange);border-radius:10px;padding:18px 20px}
.hub-problems b{color:var(--navy);display:block;margin-bottom:6px}
.hub-problems p{margin:0;color:var(--muted);font-size:15px}
.hub-feats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:24px}
.hub-feats div{background:#fff;border:1px solid var(--line);border-radius:12px;padding:20px}
.hub-feats .ic{font-size:26px}
.hub-feats h3{font-size:18px;margin:8px 0 6px}
.hub-feats p{margin:0;color:var(--muted);font-size:15px}
.hub-shots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;margin-top:24px}
.hub-shots figure{margin:0}
.hub-shots img{width:100%;border-radius:12px;border:1px solid var(--line)}
.hub-shots figcaption{font-size:14px;color:var(--muted);margin-top:8px}
.hub-start{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:24px}
.hub-start div{background:#fff;border:1px solid var(--line);border-radius:12px;padding:22px}
.hub-start .n{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--navy);color:#fff;font-weight:800}
.hub-start h3{margin:12px 0 6px;font-size:19px}
.hub-start p{margin:0 0 10px;color:var(--muted);font-size:15px}
@media (max-width:900px){.hub-hero .wrap,.hub-problems,.hub-feats,.hub-shots,.hub-start{grid-template-columns:1fr}}
</style>"""


def labhub_body():
    probs = "".join(f"<div><b>{t}</b><p>{d}</p></div>" for t, d in PROBLEMS)
    feats = "".join(f'<div><span class="ic">{i}</span><h3>{t}</h3><p>{d}</p></div>' for i, t, d in FEATURES)
    shots = "".join(f'<figure><img src="img/{f}" alt="{c} (sample data)" loading="lazy"><figcaption>{c}</figcaption></figure>' for f, c in SHOTS)
    return STYLE + f"""
<div class="hub-hero"><div class="wrap">
<div><span class="tag">Free &amp; open source · MIT licensed</span>
<h1>Research Lab Hub: run your research lab in one place</h1>
<p>An open-source platform where professors manage experimental protocols, lab inventory and team activity, and keep a private tenure &amp; promotion record. Built by Dr. Jude Okolie and shared openly so other research groups don't have to start from scratch.</p>
<div class="hub-badges"><span>Free to use</span><span>MIT licensed</span><span>Works on phone and computer</span><span>Host your own copy</span></div>
<div class="btns"><a class="btn pri" href="{APP}" target="_blank" rel="noopener">Open Research Lab Hub →</a><a class="btn" href="{GH}" target="_blank" rel="noopener">Source on GitHub</a></div></div>
<a href="{APP}" target="_blank" rel="noopener"><img src="img/labhub-dashboard.jpg" alt="Research Lab Hub dashboard (sample data)"></a>
</div></div>

<section><div class="wrap">
<span class="tag">Why it exists</span><h2>Built by a PI, from the problems of running a real lab</h2>
<p class="lede">Dr. Okolie kept running into the same problems most principal investigators know well. Research Lab Hub is his answer to them.</p>
<div class="hub-problems">{probs}</div>
</div></section>

<section class="tint"><div class="wrap">
<span class="tag">What it does</span><h2>Everything a research group needs, in one app</h2>
<div class="hub-feats">{feats}</div>
</div></section>

<section><div class="wrap">
<span class="tag">See it</span><h2>A look inside</h2>
<div class="hub-shots">{shots}</div>
<p class="muted" style="font-size:14px;margin-top:14px">Screenshots use made-up sample data.</p>
</div></section>

<section class="tint"><div class="wrap">
<span class="tag">Get started</span><h2>Use it in your own lab</h2>
<div class="hub-start">
<div><span class="n">1</span><h3>Professors</h3><p>Create an account and request a lab space. Requests are reviewed by the platform admin; once approved, invite your students.</p><a class="btn pri" href="{APP}" target="_blank" rel="noopener">Create an account</a></div>
<div><span class="n">2</span><h3>Students</h3><p>Use the invitation link from your PI to join your lab, then sign in with your email and password.</p><a class="btn" href="{APP}" target="_blank" rel="noopener">Sign in</a></div>
<div><span class="n">3</span><h3>Host your own</h3><p>Any lab, department or institution can deploy a private copy in about 10 minutes with the one-click Deploy to Netlify button in the README.</p><a class="btn" href="{GH}#host-your-own-platform" target="_blank" rel="noopener">Setup guide</a></div>
</div>
<p style="margin-top:22px"><b>On your phone, at the bench:</b> no app store needed. Open <a href="{APP}" target="_blank" rel="noopener">okolielab-hub.netlify.app</a> in Safari (iPhone/iPad: Share → Add to Home Screen) or Chrome (Android: ⋮ → Install app), and it opens full screen like any other app.</p>
</div></section>

<section><div class="wrap cols">
<div><span class="tag">Open source</span><h2>Contribute</h2><p>Bug reports, feature ideas, documentation and code are all welcome, especially from labs in other fields.</p>
<p><a href="{GH}/issues" target="_blank" rel="noopener">Issues</a> · <a href="{GH}/blob/main/CONTRIBUTING.md" target="_blank" rel="noopener">Contributing guide</a> · <a href="{GH}/blob/main/CODE_OF_CONDUCT.md" target="_blank" rel="noopener">Code of Conduct</a> · <a href="{APP}/privacy" target="_blank" rel="noopener">Privacy &amp; data security</a> · <a href="{GH}/blob/main/LICENSE" target="_blank" rel="noopener">MIT License</a></p></div>
<div class="callout"><h3 style="margin-top:0">Questions about using it in your lab?</h3><p>Contact Dr. Okolie at <a href="mailto:jude.okolie@bucknell.edu?subject=Research%20Lab%20Hub">jude.okolie@bucknell.edu</a>.</p></div>
</div></section>
"""
