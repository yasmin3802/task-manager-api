export function logger(req, res, next) {
  const start = Date.now();

  res.on("finish", () => {
    const ms = Date.now() - start;
    console.log(
      `${req.id.slice(0, 8)} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`,
    );
  });

  next();
}
