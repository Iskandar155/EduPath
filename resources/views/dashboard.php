<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Dashboard | EduPath</title>
  <style>
    :root { --ink:#16202a; --muted:#607080; --line:#d9e1e8; --blue:#1167b1; --green:#1f8a70; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    * { box-sizing:border-box; }
    body { margin:0; color:var(--ink); background:#fbfcfd; }
    header { min-height:72px; display:flex; align-items:center; justify-content:space-between; gap:16px; padding:18px 28px; border-bottom:1px solid var(--line); background:white; }
    .brand { display:flex; align-items:center; gap:12px; }
    .mark { width:42px; height:42px; border-radius:8px; display:grid; place-items:center; color:white; font-weight:900; background:conic-gradient(from 210deg, #1167b1, #1f8a70, #f3b23c, #1167b1); }
    main { max-width:980px; margin:0 auto; padding:30px; }
    h1 { margin:0 0 8px; font-size:2rem; letter-spacing:0; }
    p { margin:0; color:var(--muted); line-height:1.55; }
    .panel { margin-top:24px; padding:22px; background:white; border:1px solid var(--line); border-radius:8px; box-shadow:0 12px 34px rgba(22,32,42,.08); }
    .actions { display:flex; gap:10px; flex-wrap:wrap; margin-top:20px; }
    a, button { min-height:42px; border-radius:8px; padding:10px 14px; font-weight:800; text-decoration:none; display:inline-flex; align-items:center; justify-content:center; }
    a { background:var(--blue); color:white; }
    button { border:1px solid var(--line); background:white; color:var(--ink); cursor:pointer; }
    form { margin:0; }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <div class="mark">EP</div>
      <strong>EduPath</strong>
    </div>
    <form method="post" action="<?php echo route('logout'); ?>">
      <?php echo csrf_field(); ?>
      <button type="submit">Log out</button>
    </form>
  </header>
  <main>
    <h1>Hello, <?php echo e(auth()->user()->name); ?></h1>
    <p>You are logged in to EduPath.</p>
    <div class="panel">
      <h2>Student Pathway Advisor</h2>
      <p>Use the EduPath advisor to classify student interests and map subject choices to undergraduate pathway readiness.</p>
      <div class="actions">
        <a href="<?php echo url('/'); ?>">Open EduPath advisor</a>
      </div>
    </div>
  </main>
</body>
</html>
