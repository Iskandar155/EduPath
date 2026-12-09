<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>EduPath Subject Advisor</title>
  <style>
    :root {
      color-scheme: light;
      --ink: #16202a;
      --muted: #607080;
      --line: #d9e1e8;
      --soft: #f4f7f8;
      --panel: #ffffff;
      --blue: #1167b1;
      --green: #1f8a70;
      --amber: #b76b00;
      --red: #bb3e3e;
      --shadow: 0 18px 50px rgba(22, 32, 42, .12);
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      background:
        linear-gradient(120deg, rgba(17, 103, 177, .08), transparent 34%),
        linear-gradient(20deg, rgba(31, 138, 112, .10), transparent 38%),
        #fbfcfd;
      color: var(--ink);
    }

    button,
    input,
    textarea {
      font: inherit;
    }

    .app {
      min-height: 100vh;
      display: grid;
      grid-template-columns: 300px minmax(0, 1fr);
    }

    aside {
      border-right: 1px solid var(--line);
      background: rgba(255, 255, 255, .82);
      backdrop-filter: blur(18px);
      padding: 28px 22px;
      position: sticky;
      top: 0;
      height: 100vh;
      overflow: auto;
    }

    main {
      padding: 30px;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 28px;
    }

    .brand-mark {
      width: 44px;
      height: 44px;
      border-radius: 8px;
      background: conic-gradient(from 210deg, #1167b1, #1f8a70, #f3b23c, #1167b1);
      display: grid;
      place-items: center;
      color: white;
      font-weight: 900;
      box-shadow: 0 12px 24px rgba(17, 103, 177, .25);
    }

    h1,
    h2,
    h3,
    p {
      margin-top: 0;
    }

    h1 {
      font-size: clamp(2rem, 5vw, 4.2rem);
      line-height: .98;
      letter-spacing: 0;
      max-width: 900px;
      margin-bottom: 18px;
    }

    h2 {
      font-size: 1.25rem;
      margin-bottom: 14px;
    }

    h3 {
      font-size: 1rem;
      margin-bottom: 8px;
    }

    .muted {
      color: var(--muted);
    }

    .nav-step {
      display: flex;
      gap: 10px;
      align-items: center;
      padding: 12px 10px;
      border-radius: 8px;
      color: var(--muted);
      min-height: 48px;
    }

    .nav-step strong {
      color: var(--ink);
      font-size: .9rem;
    }

    .account-nav {
      border-top: 1px solid var(--line);
      margin-top: 20px;
      padding-top: 18px;
      display: grid;
      gap: 10px;
    }

    .account-nav a,
    .account-nav button {
      min-height: 40px;
      border-radius: 8px;
      padding: 9px 12px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      text-decoration: none;
    }

    .account-nav a {
      background: var(--blue);
      color: white;
    }

    .account-nav a.secondary {
      background: white;
      color: var(--ink);
      border: 1px solid var(--line);
    }

    .account-nav button {
      width: 100%;
      background: white;
      color: var(--ink);
      border: 1px solid var(--line);
    }

    .account-nav form {
      margin: 0;
    }

    .step-dot {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      border: 1px solid var(--line);
      display: grid;
      place-items: center;
      color: var(--blue);
      flex: 0 0 auto;
      background: white;
    }

    .hero {
      min-height: 360px;
      display: grid;
      grid-template-columns: minmax(0, 1.05fr) minmax(300px, .95fr);
      gap: 28px;
      align-items: center;
      margin-bottom: 28px;
    }

    .hero-copy {
      padding: 18px 0;
    }

    .hero-copy p {
      max-width: 720px;
      font-size: 1.08rem;
      line-height: 1.6;
    }

    .subject-map {
      min-height: 300px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: white;
      box-shadow: var(--shadow);
      padding: 22px;
      display: grid;
      gap: 14px;
    }

    .map-row {
      display: grid;
      grid-template-columns: 98px minmax(0, 1fr);
      gap: 14px;
      align-items: center;
    }

    .map-tag {
      font-weight: 800;
      color: white;
      border-radius: 6px;
      padding: 10px 12px;
      text-align: center;
    }

    .map-tag.form3 {
      background: var(--blue);
    }

    .map-tag.stream {
      background: var(--green);
    }

    .map-tag.degree {
      background: var(--amber);
    }

    .map-bar {
      min-height: 56px;
      border: 1px dashed #c7d2dc;
      border-radius: 8px;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px;
      flex-wrap: wrap;
    }

    .chip {
      display: inline-flex;
      align-items: center;
      min-height: 32px;
      padding: 6px 10px;
      border-radius: 999px;
      border: 1px solid #cfdae3;
      background: #f8fafb;
      font-size: .88rem;
      color: #344554;
    }

    .grid {
      display: grid;
      grid-template-columns: minmax(320px, .88fr) minmax(0, 1.12fr);
      gap: 22px;
      align-items: start;
    }

    section {
      border-top: 1px solid var(--line);
      padding-top: 28px;
      margin-top: 28px;
    }

    .panel,
    .result-card {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 8px;
      box-shadow: 0 10px 30px rgba(22, 32, 42, .08);
    }

    .panel {
      padding: 20px;
    }

    label {
      display: block;
      font-weight: 700;
      margin-bottom: 8px;
    }

    textarea {
      width: 100%;
      min-height: 116px;
      resize: vertical;
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 12px;
      color: var(--ink);
      background: white;
      line-height: 1.5;
    }

    input[type="text"],
    select {
      width: 100%;
      min-height: 42px;
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 9px 11px;
      color: var(--ink);
      background: white;
    }

    .field-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-top: 16px;
    }

    .field-grid.full {
      grid-template-columns: 1fr;
    }

    .subheading {
      margin: 20px 0 10px;
      font-size: .95rem;
      color: var(--ink);
      font-weight: 900;
    }

    .student-account {
      border: 1px solid var(--line);
      border-radius: 8px;
      background: #f8fafb;
      padding: 12px;
      margin: 16px 0;
      line-height: 1.5;
    }

    .student-account strong {
      color: var(--blue);
    }

    .control {
      margin-top: 18px;
    }

    .slider-label {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-weight: 700;
      margin-bottom: 7px;
    }

    input[type="range"] {
      width: 100%;
      accent-color: var(--blue);
    }

    .segmented {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }

    .segmented input {
      position: absolute;
      opacity: 0;
      pointer-events: none;
    }

    .segmented span {
      display: grid;
      place-items: center;
      min-height: 42px;
      border-radius: 8px;
      border: 1px solid var(--line);
      background: #f8fafb;
      cursor: pointer;
      font-weight: 700;
      text-align: center;
      padding: 8px;
    }

    .segmented input:checked + span {
      border-color: var(--blue);
      color: var(--blue);
      background: #eaf4ff;
    }

    .checkbox-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .checkbox-grid label {
      min-height: 42px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: #f8fafb;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      cursor: pointer;
      font-weight: 700;
      margin: 0;
    }

    .checkbox-grid input {
      accent-color: var(--blue);
    }

    .actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-top: 20px;
    }

    button {
      border: 0;
      border-radius: 8px;
      min-height: 44px;
      padding: 10px 14px;
      display: inline-flex;
      gap: 8px;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      font-weight: 800;
      color: white;
      background: var(--blue);
    }

    button.secondary {
      background: white;
      color: var(--ink);
      border: 1px solid var(--line);
    }

    .icon {
      width: 18px;
      height: 18px;
      stroke: currentColor;
      stroke-width: 2;
      fill: none;
      stroke-linecap: round;
      stroke-linejoin: round;
      flex: 0 0 auto;
    }

    .results {
      display: grid;
      gap: 14px;
    }

    .result-card {
      padding: 18px;
      display: grid;
      gap: 12px;
    }

    .result-head {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      align-items: start;
    }

    .score {
      min-width: 82px;
      text-align: right;
      font-weight: 900;
      color: var(--green);
      font-size: 1.25rem;
    }

    .meter {
      height: 9px;
      border-radius: 999px;
      background: #e8eef2;
      overflow: hidden;
    }

    .meter span {
      display: block;
      height: 100%;
      width: var(--value);
      background: linear-gradient(90deg, var(--green), var(--blue));
    }

    .lists {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }

    .mapper {
      display: grid;
      grid-template-columns: repeat(4, minmax(140px, 1fr));
      gap: 10px;
      align-items: stretch;
    }

    .map-stage {
      border: 1px solid var(--line);
      border-radius: 8px;
      background: #f8fafb;
      padding: 12px;
      min-height: 150px;
      display: grid;
      grid-template-rows: auto 1fr;
      gap: 8px;
      position: relative;
    }

    .map-stage:not(:last-child)::after {
      content: ">";
      position: absolute;
      right: -11px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--blue);
      font-weight: 900;
      background: white;
      border: 1px solid var(--line);
      border-radius: 999px;
      width: 22px;
      height: 22px;
      display: grid;
      place-items: center;
      z-index: 1;
    }

    .map-stage strong {
      color: var(--blue);
      font-size: .88rem;
    }

    .map-stage ul {
      padding-left: 16px;
      font-size: .9rem;
    }

    .route-note {
      border-left: 4px solid var(--green);
      background: #edf8f4;
      color: #1f5e4f;
      padding: 10px 12px;
      border-radius: 8px;
      line-height: 1.45;
    }

    ul {
      margin: 0;
      padding-left: 19px;
      color: #344554;
      line-height: 1.55;
    }

    .uni-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(160px, 1fr));
      gap: 12px;
    }

    .uni {
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 14px;
      background: #fff;
      min-height: 154px;
    }

    .uni strong {
      display: block;
      margin-bottom: 8px;
      color: var(--blue);
    }

    .notice {
      border-left: 4px solid var(--amber);
      background: #fff8eb;
      color: #60410d;
      padding: 12px 14px;
      border-radius: 8px;
      line-height: 1.5;
      margin-top: 16px;
    }

    .empty {
      padding: 34px;
      text-align: center;
      border: 1px dashed #b9c8d3;
      border-radius: 8px;
      color: var(--muted);
      background: rgba(255,255,255,.62);
    }

    footer {
      margin-top: 28px;
      color: var(--muted);
      font-size: .9rem;
    }

    @media (max-width: 980px) {
      .app {
        grid-template-columns: 1fr;
      }

      aside {
        position: static;
        height: auto;
        border-right: 0;
        border-bottom: 1px solid var(--line);
        padding: 18px;
      }

      .nav {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
      }

      .hero,
      .grid,
      .lists {
        grid-template-columns: 1fr;
      }

      main {
        padding: 22px;
      }

      .uni-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 620px) {
      aside {
        padding: 16px;
      }

      main {
        padding: 16px;
      }

      .nav {
        grid-template-columns: 1fr;
      }

      .map-row {
        grid-template-columns: 1fr;
      }

      .uni-grid {
        grid-template-columns: 1fr;
      }

      .segmented {
        grid-template-columns: 1fr;
      }

      .field-grid,
      .checkbox-grid,
      .mapper {
        grid-template-columns: 1fr;
      }

      .map-stage:not(:last-child)::after {
        content: "v";
        right: 50%;
        top: auto;
        bottom: -16px;
        transform: translateX(50%);
      }

      .result-head {
        display: block;
      }

      .score {
        margin-top: 8px;
        text-align: left;
      }
    }
  </style>
</head>
<body>
  <div class="app">
    <aside>
      <div class="brand">
        <div class="brand-mark">EP</div>
        <div>
          <strong>EduPath</strong>
          <div class="muted">Form 3 subject advisor</div>
        </div>
      </div>
      <div class="nav" aria-label="Workflow">
        <div class="nav-step">
          <div class="step-dot">1</div>
          <div><strong>Profile</strong><br><span>Interest and strengths</span></div>
        </div>
        <div class="nav-step">
          <div class="step-dot">2</div>
          <div><strong>Classify</strong><br><span>AI pathway matching</span></div>
        </div>
        <div class="nav-step">
          <div class="step-dot">3</div>
          <div><strong>Plan</strong><br><span>Subjects and degrees</span></div>
        </div>
      </div>
      <div class="account-nav" aria-label="Account">
        <?php if (auth()->check()): ?>
          <div class="muted">Signed in as <strong><?php echo e(auth()->user()->name); ?></strong></div>
          <a href="<?php echo route('dashboard'); ?>">Dashboard</a>
          <form method="post" action="<?php echo route('logout'); ?>">
            <?php echo csrf_field(); ?>
            <button type="submit">Log out</button>
          </form>
        <?php else: ?>
          <a href="<?php echo route('login'); ?>">Log in</a>
          <a class="secondary" href="<?php echo route('register'); ?>">Register</a>
        <?php endif; ?>
      </div>
    </aside>

    <main>
      <div class="hero">
        <div class="hero-copy">
          <h1>EduPath</h1>
          <p>Responsive guidance for Form 3 students choosing upper-secondary subjects, with AI-style classification that links interests to Computing, ICT, Business, and Accounting undergraduate pathways at UPSI, UiTM, UTM, and UTHM.</p>
          <div class="actions">
            <button type="button" id="sampleBtn" title="Load a sample student profile">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v4"/><path d="M12 18v4"/><path d="m4.93 4.93 2.83 2.83"/><path d="m16.24 16.24 2.83 2.83"/><path d="M2 12h4"/><path d="M18 12h4"/><path d="m4.93 19.07 2.83-2.83"/><path d="m16.24 7.76 2.83-2.83"/></svg>
              Sample
            </button>
            <button type="button" class="secondary" id="resetBtn" title="Clear the form">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v6h6"/></svg>
              Reset
            </button>
          </div>
        </div>
        <div class="subject-map" aria-label="EduPath pathway map">
          <div class="map-row">
            <div class="map-tag form3">Form 3</div>
            <div class="map-bar">
              <span class="chip">Interests</span>
              <span class="chip">Aptitude</span>
              <span class="chip">Career goals</span>
            </div>
          </div>
          <div class="map-row">
            <div class="map-tag stream">Form 4</div>
            <div class="map-bar">
              <span class="chip">Additional Math</span>
              <span class="chip">Computer Science</span>
              <span class="chip">Economics</span>
              <span class="chip">Accounting</span>
              <span class="chip">Business</span>
            </div>
          </div>
          <div class="map-row">
            <div class="map-tag degree">Degree</div>
            <div class="map-bar">
              <span class="chip">Computing</span>
              <span class="chip">ICT</span>
              <span class="chip">Business</span>
              <span class="chip">Accounting</span>
            </div>
          </div>
        </div>
      </div>

      <section class="grid">
        <div class="panel">
          <h2>Student Profile</h2>
          <div class="student-account">
            <?php if (auth()->check()): ?>
              Student name: <strong><?php echo e(auth()->user()->name); ?></strong>
            <?php else: ?>
              Student name will be taken from the account after registration. Please register or log in first.
            <?php endif; ?>
          </div>

          <div class="control">
            <label>What does the student enjoy learning or doing?</label>
            <div class="checkbox-grid">
              <label><input type="checkbox" name="interest" value="coding software app website logic"> Coding, apps, or websites</label>
              <label><input type="checkbox" name="interest" value="logic puzzle algorithm data calculate"> Solving puzzles or data problems</label>
              <label><input type="checkbox" name="interest" value="computer network security system technology device"> Computers, networks, or devices</label>
              <label><input type="checkbox" name="interest" value="multimedia design website technology"> Digital design or multimedia</label>
              <label><input type="checkbox" name="interest" value="business sell marketing customer entrepreneur"> Selling, marketing, or business ideas</label>
              <label><input type="checkbox" name="interest" value="leader present manage strategy communication"> Leading, presenting, or managing</label>
              <label><input type="checkbox" name="interest" value="money finance budget expense spreadsheet"> Money, budgeting, or finance</label>
              <label><input type="checkbox" name="interest" value="account audit tax ledger detail calculate"> Accounting, records, or details</label>
            </div>
          </div>

          <h3 class="subheading">Academic Results</h3>
          <div class="field-grid">
            <div>
              <label for="mathGrade">Mathematics</label>
              <select id="mathGrade">
                <option value="5">A</option>
                <option value="4" selected>B</option>
                <option value="3">C</option>
                <option value="2">D</option>
                <option value="1">E</option>
              </select>
            </div>
            <div>
              <label for="scienceGrade">Science</label>
              <select id="scienceGrade">
                <option value="5">A</option>
                <option value="4" selected>B</option>
                <option value="3">C</option>
                <option value="2">D</option>
                <option value="1">E</option>
              </select>
            </div>
            <div>
              <label for="englishGrade">English</label>
              <select id="englishGrade">
                <option value="5">A</option>
                <option value="4" selected>B</option>
                <option value="3">C</option>
                <option value="2">D</option>
                <option value="1">E</option>
              </select>
            </div>
            <div>
              <label for="businessGrade">Business or Accounting basics</label>
              <select id="businessGrade">
                <option value="5">A</option>
                <option value="4">B</option>
                <option value="3" selected>C</option>
                <option value="2">D</option>
                <option value="1">E</option>
                <option value="0">Not taken</option>
              </select>
            </div>
          </div>

          <div class="control">
            <div class="slider-label"><span>Math confidence</span><output id="mathOut">3</output></div>
            <input type="range" id="mathRange" min="1" max="5" value="3">
          </div>
          <div class="control">
            <div class="slider-label"><span>Technology curiosity</span><output id="techOut">3</output></div>
            <input type="range" id="techRange" min="1" max="5" value="3">
          </div>
          <div class="control">
            <div class="slider-label"><span>Business communication</span><output id="bizOut">3</output></div>
            <input type="range" id="bizRange" min="1" max="5" value="3">
          </div>

          <div class="control">
            <label>Preferred learning style</label>
            <div class="segmented">
              <label><input type="radio" name="style" value="hands-on" checked><span>Hands-on projects</span></label>
              <label><input type="radio" name="style" value="analysis"><span>Analysis and reports</span></label>
            </div>
          </div>

          <div class="control">
            <label>Preferred career fields</label>
            <div class="checkbox-grid">
              <label><input type="checkbox" name="career" value="computing"> Computing</label>
              <label><input type="checkbox" name="career" value="ict"> ICT</label>
              <label><input type="checkbox" name="career" value="business"> Business</label>
              <label><input type="checkbox" name="career" value="accounting"> Accounting</label>
            </div>
          </div>

          <div class="actions">
            <button type="button" id="classifyBtn" title="Classify student pathway">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18"/><path d="M3 12h18"/><path d="m5 5 14 14"/><path d="m19 5-14 14"/></svg>
              Classify
            </button>
          </div>
          <div class="notice">Prototype dataset: prerequisites are simplified planning signals, not official admission rules. Verify exact programme requirements with each university before counselling decisions.</div>
        </div>

        <div>
          <h2>Recommended Pathways</h2>
          <div id="results" class="results">
            <div class="empty">Complete the profile and run the classifier to see a visual pathway map from Form 4 subjects to post-SPM route, degree, and career.</div>
          </div>
        </div>
      </section>

      <section>
        <h2>University Degree Signals</h2>
        <div class="uni-grid" id="uniGrid"></div>
      </section>

      <footer>Built for EduPath concept validation. The mapper uses academic results, interests, and career preferences to visualize possible routes; final admission decisions still depend on official institution requirements.</footer>
    </main>
  </div>

  <script>
    const pathways = [
      {
        id: "computing",
        title: "Computing",
        keywords: ["code", "coding", "program", "software", "app", "algorithm", "logic", "robot", "game", "data", "website", "ai"],
        weights: { math: 1.15, tech: 1.35, biz: .35 },
        academicWeights: { mathGrade: 1.35, scienceGrade: 1.1, englishGrade: .45, businessGrade: .15 },
        form4Subjects: ["Additional Mathematics", "Computer Science", "Physics or Science", "English"],
        postSpmRoutes: ["Matriculation Science / Computer Science", "Diploma in Computer Science or Software Engineering", "Kolej Vokasional IT pathway", "Sijil Kemahiran Malaysia in Programming or IT Support"],
        degrees: ["Computer Science", "Software Engineering", "Data Science or Artificial Intelligence"],
        careers: ["Software engineer", "Data analyst", "AI application developer"],
        prerequisites: ["Strong Mathematics or Additional Mathematics foundation", "Science or technical subject helpful", "English and MUET readiness"]
      },
      {
        id: "ict",
        title: "ICT",
        keywords: ["network", "computer", "support", "security", "multimedia", "database", "system", "device", "design", "website", "technology"],
        weights: { math: .78, tech: 1.45, biz: .5 },
        academicWeights: { mathGrade: .9, scienceGrade: .75, englishGrade: .65, businessGrade: .25 },
        form4Subjects: ["Computer Science", "Graphic Communication or RBT", "Mathematics", "English"],
        postSpmRoutes: ["Diploma in Information Technology", "Diploma in Network or Cybersecurity", "Kolej Vokasional Computer Systems pathway", "Sijil in IT Support or Multimedia"],
        degrees: ["Information Technology", "Information Systems", "Network or Cybersecurity"],
        careers: ["ICT officer", "Network support specialist", "Systems analyst"],
        prerequisites: ["Credit-level Mathematics signal", "Technical computing exposure", "Communication skills for user support"]
      },
      {
        id: "business",
        title: "Business",
        keywords: ["business", "sell", "marketing", "manage", "leader", "present", "entrepreneur", "customer", "strategy", "economics"],
        weights: { math: .55, tech: .45, biz: 1.45 },
        academicWeights: { mathGrade: .55, scienceGrade: .2, englishGrade: .95, businessGrade: 1.25 },
        form4Subjects: ["Business", "Economics", "Accounting basics", "English"],
        postSpmRoutes: ["Diploma in Business Studies", "Diploma in Marketing or Management", "Matriculation Accounting / Business-related route", "Sijil in Business Administration"],
        degrees: ["Business Administration", "Marketing", "Management or Entrepreneurship"],
        careers: ["Business analyst", "Marketing executive", "Operations manager"],
        prerequisites: ["Mathematics credit supports quantitative business courses", "English communication strength", "Economics or Business subject alignment"]
      },
      {
        id: "accounting",
        title: "Accounting",
        keywords: ["account", "money", "finance", "budget", "tax", "audit", "expense", "spreadsheet", "detail", "calculate", "ledger"],
        weights: { math: 1.05, tech: .55, biz: 1.1 },
        academicWeights: { mathGrade: 1.15, scienceGrade: .2, englishGrade: .55, businessGrade: 1.35 },
        form4Subjects: ["Accounting", "Mathematics or Additional Mathematics", "Economics", "English"],
        postSpmRoutes: ["Diploma in Accounting", "Matriculation Accounting route", "Sijil in Accounting or Bookkeeping", "Kolej Vokasional Business / Accounting pathway"],
        degrees: ["Accounting", "Finance", "Accountancy or Audit"],
        careers: ["Accountant", "Auditor", "Financial controller"],
        prerequisites: ["Strong Mathematics and accounting fundamentals", "Attention to detail and ethics", "Business or Economics subject alignment"]
      }
    ];

    const universities = [
      { name: "UPSI", focus: "Education-oriented technology, business, and accounting routes.", signal: "Match subject choice to programme cluster and prepare Mathematics plus English/MUET evidence." },
      { name: "UiTM", focus: "Broad Computing, ICT, Business, and Accountancy pathways.", signal: "SPM Mathematics and English strength commonly matter; Accounting routes benefit from Accounting or Economics." },
      { name: "UTM", focus: "Technology-heavy Computing and ICT progression.", signal: "Additional Mathematics and technical science exposure are strong preparation signals for computing degrees." },
      { name: "UTHM", focus: "Technical university pathways with applied ICT, business, and technology management.", signal: "Hands-on technical subjects, Mathematics, and communication readiness support application strength." }
    ];

    const mathRange = document.querySelector("#mathRange");
    const techRange = document.querySelector("#techRange");
    const bizRange = document.querySelector("#bizRange");
    const gradeFields = ["mathGrade", "scienceGrade", "englishGrade", "businessGrade"];
    const mathOut = document.querySelector("#mathOut");
    const techOut = document.querySelector("#techOut");
    const bizOut = document.querySelector("#bizOut");
    const results = document.querySelector("#results");
    const uniGrid = document.querySelector("#uniGrid");

    function iconCheck() {
      return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m20 6-11 11-5-5"/></svg>';
    }

    function syncOutputs() {
      mathOut.value = mathRange.value;
      techOut.value = techRange.value;
      bizOut.value = bizRange.value;
    }

    function keywordHits(text, keywords) {
      return keywords.filter(word => text.includes(word));
    }

    function selectedCareerFields() {
      return [...document.querySelectorAll("input[name='career']:checked")].map(input => input.value);
    }

    function selectedInterestText() {
      return [...document.querySelectorAll("input[name='interest']:checked")]
        .map(input => input.value)
        .join(" ")
        .toLowerCase();
    }

    function routeRecommendation(pathway, grades) {
      const average = (grades.mathGrade + grades.scienceGrade + grades.englishGrade + grades.businessGrade) / 4;
      const technicalReady = grades.mathGrade >= 4 && grades.scienceGrade >= 4;
      const businessReady = grades.englishGrade >= 4 && grades.businessGrade >= 4;
      const accountingReady = grades.mathGrade >= 4 && grades.businessGrade >= 4;

      if (["computing", "ict"].includes(pathway.id) && technicalReady) {
        return "Academic signal is strong for a technology-heavy route such as Matriculation or a Computing/ICT diploma.";
      }

      if (pathway.id === "business" && businessReady) {
        return "Academic signal is strong for Business diploma or business-related matriculation preparation.";
      }

      if (pathway.id === "accounting" && accountingReady) {
        return "Academic signal is strong for Accounting diploma or accounting-focused matriculation preparation.";
      }

      if (average >= 3) {
        return "Academic signal supports a diploma or Kolej Vokasional route before degree entry.";
      }

      return "Academic signal suggests starting with a sijil or skills pathway, then progressing upward when results improve.";
    }

    function classify() {
      const text = selectedInterestText();
      const scores = {
        math: Number(mathRange.value),
        tech: Number(techRange.value),
        biz: Number(bizRange.value)
      };
      const grades = Object.fromEntries(gradeFields.map(id => [id, Number(document.querySelector(`#${id}`).value)]));
      const careersSelected = selectedCareerFields();
      const style = document.querySelector("input[name='style']:checked").value;

      const ranked = pathways.map(pathway => {
        const hits = keywordHits(text, pathway.keywords);
        const aptitude = (scores.math * pathway.weights.math) + (scores.tech * pathway.weights.tech) + (scores.biz * pathway.weights.biz);
        const academic = Object.entries(pathway.academicWeights).reduce((total, [grade, weight]) => total + (grades[grade] * weight), 0);
        const keywordScore = hits.length * 2.15;
        const careerBoost = careersSelected.includes(pathway.id) ? 4.2 : 0;
        const styleBoost = style === "hands-on" && ["computing", "ict"].includes(pathway.id) ? .85 : style === "analysis" && ["business", "accounting"].includes(pathway.id) ? .85 : 0;
        const raw = aptitude + academic + keywordScore + careerBoost + styleBoost;
        const signals = [
          hits.length ? `Interest keywords: ${hits.join(", ")}` : "Interest keywords: none yet",
          `Academic strength: ${Math.round(academic * 10) / 10}`,
          careersSelected.includes(pathway.id) ? "Preferred career field selected" : "Career preference not selected"
        ];
        return { ...pathway, hits, signals, routeNote: routeRecommendation(pathway, grades), score: Math.round(Math.min(98, 28 + raw * 4.1)) };
      }).sort((a, b) => b.score - a.score);

      renderResults(ranked);
    }

    function renderResults(ranked) {
      results.innerHTML = ranked.map((pathway, index) => `
        <article class="result-card">
          <div class="result-head">
            <div>
              <h3>${index + 1}. ${pathway.title}</h3>
              <p class="muted">${pathway.hits.length ? "Matched interests: " + pathway.hits.join(", ") : "Matched mainly through academic and aptitude profile."}</p>
            </div>
            <div class="score">${pathway.score}%</div>
          </div>
          <div class="meter" aria-label="${pathway.title} match score"><span style="--value: ${pathway.score}%"></span></div>
          <div class="route-note">${pathway.routeNote}</div>
          <div class="mapper" aria-label="${pathway.title} pathway mapper">
            <div class="map-stage">
              <strong>Form 4 Subjects</strong>
              <ul>${pathway.form4Subjects.map(item => `<li>${item}</li>`).join("")}</ul>
            </div>
            <div class="map-stage">
              <strong>After SPM Route</strong>
              <ul>${pathway.postSpmRoutes.map(item => `<li>${item}</li>`).join("")}</ul>
            </div>
            <div class="map-stage">
              <strong>Degree Direction</strong>
              <ul>${pathway.degrees.map(item => `<li>${item}</li>`).join("")}</ul>
            </div>
            <div class="map-stage">
              <strong>Suggested Careers</strong>
              <ul>${pathway.careers.map(item => `<li>${item}</li>`).join("")}</ul>
            </div>
          </div>
          <div>
            <h3>${iconCheck()} Degree readiness notes</h3>
            <ul>${pathway.prerequisites.map(item => `<li>${item}</li>`).join("")}</ul>
          </div>
          <div>
            <h3>${iconCheck()} Classification signals</h3>
            <ul>${pathway.signals.map(item => `<li>${item}</li>`).join("")}</ul>
          </div>
        </article>
      `).join("");
    }

    function renderUniversities() {
      uniGrid.innerHTML = universities.map(uni => `
        <article class="uni">
          <strong>${uni.name}</strong>
          <p>${uni.focus}</p>
          <p class="muted">${uni.signal}</p>
        </article>
      `).join("");
    }

    document.querySelector("#classifyBtn").addEventListener("click", classify);
    document.querySelector("#sampleBtn").addEventListener("click", () => {
      document.querySelectorAll("input[name='interest']").forEach(input => {
        input.checked = [
          "coding software app website logic",
          "logic puzzle algorithm data calculate",
          "money finance budget expense spreadsheet",
          "business sell marketing customer entrepreneur"
        ].includes(input.value);
      });
      document.querySelector("#mathGrade").value = 5;
      document.querySelector("#scienceGrade").value = 4;
      document.querySelector("#englishGrade").value = 4;
      document.querySelector("#businessGrade").value = 4;
      mathRange.value = 4;
      techRange.value = 5;
      bizRange.value = 4;
      document.querySelector("input[value='hands-on']").checked = true;
      document.querySelectorAll("input[name='career']").forEach(input => {
        input.checked = ["computing", "accounting"].includes(input.value);
      });
      syncOutputs();
      classify();
    });
    document.querySelector("#resetBtn").addEventListener("click", () => {
      document.querySelectorAll("input[name='interest']").forEach(input => {
        input.checked = false;
      });
      document.querySelector("#mathGrade").value = 4;
      document.querySelector("#scienceGrade").value = 4;
      document.querySelector("#englishGrade").value = 4;
      document.querySelector("#businessGrade").value = 3;
      mathRange.value = 3;
      techRange.value = 3;
      bizRange.value = 3;
      document.querySelector("input[value='hands-on']").checked = true;
      document.querySelectorAll("input[name='career']").forEach(input => {
        input.checked = false;
      });
      syncOutputs();
      results.innerHTML = '<div class="empty">Complete the profile and run the classifier to see a visual pathway map from Form 4 subjects to post-SPM route, degree, and career.</div>';
    });

    [mathRange, techRange, bizRange].forEach(input => input.addEventListener("input", syncOutputs));
    syncOutputs();
    renderUniversities();
  </script>
</body>
</html>
