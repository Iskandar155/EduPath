<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Register | EduPath</title>
  <style>
    :root { --ink:#16202a; --muted:#607080; --line:#d9e1e8; --blue:#1167b1; --green:#1f8a70; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    * { box-sizing: border-box; }
    body { margin:0; min-height:100vh; display:grid; place-items:center; padding:24px; color:var(--ink); background:linear-gradient(120deg, rgba(17,103,177,.10), transparent 38%), linear-gradient(20deg, rgba(31,138,112,.12), transparent 42%), #fbfcfd; }
    main { width:min(100%, 480px); background:white; border:1px solid var(--line); border-radius:8px; padding:28px; box-shadow:0 18px 50px rgba(22,32,42,.12); }
    .brand { display:flex; align-items:center; gap:12px; margin-bottom:24px; }
    .mark { width:44px; height:44px; border-radius:8px; display:grid; place-items:center; color:white; font-weight:900; background:conic-gradient(from 210deg, #1167b1, #1f8a70, #f3b23c, #1167b1); }
    h1 { margin:0 0 8px; font-size:1.7rem; letter-spacing:0; }
    p { margin:0; color:var(--muted); line-height:1.5; }
    form { margin-top:24px; display:grid; gap:16px; }
    label { display:block; font-weight:800; margin-bottom:7px; }
    input { width:100%; min-height:44px; border:1px solid var(--line); border-radius:8px; padding:10px 12px; }
    .error { color:#bb3e3e; font-size:.9rem; margin-top:6px; }
    button, .link-btn { min-height:44px; border-radius:8px; border:0; padding:10px 14px; font-weight:800; cursor:pointer; text-decoration:none; display:inline-flex; align-items:center; justify-content:center; }
    button { background:var(--blue); color:white; }
    .actions { display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
    .link-btn { color:var(--blue); background:#eef6fd; }
    .home { margin-top:18px; display:inline-block; color:var(--muted); text-decoration:none; }
  </style>
</head>
<body>
  <main>
    <div class="brand">
      <div class="mark">EP</div>
      <div>
        <h1>Create account</h1>
        <p>Register with the student name that EduPath will use in the advisor.</p>
      </div>
    </div>

    <form method="post" action="<?php echo route('register.store'); ?>">
      <?php echo csrf_field(); ?>
      <div>
        <label for="name">Student name</label>
        <input id="name" name="name" value="<?php echo e(old('name')); ?>" required autofocus>
        <?php if ($errors->has('name')): ?><div class="error"><?php echo e($errors->first('name')); ?></div><?php endif; ?>
      </div>
      <div>
        <label for="email">Email</label>
        <input id="email" name="email" type="email" value="<?php echo e(old('email')); ?>" required>
        <?php if ($errors->has('email')): ?><div class="error"><?php echo e($errors->first('email')); ?></div><?php endif; ?>
      </div>
      <div>
        <label for="password">Password</label>
        <input id="password" name="password" type="password" required>
        <?php if ($errors->has('password')): ?><div class="error"><?php echo e($errors->first('password')); ?></div><?php endif; ?>
      </div>
      <div>
        <label for="password_confirmation">Confirm password</label>
        <input id="password_confirmation" name="password_confirmation" type="password" required>
      </div>
      <div class="actions">
        <button type="submit">Register</button>
        <a class="link-btn" href="<?php echo route('login'); ?>">Log in</a>
      </div>
    </form>
    <a class="home" href="<?php echo url('/'); ?>">Back to EduPath</a>
  </main>
</body>
</html>
