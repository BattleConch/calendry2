{pkgs}: {
  deps = [
    pkgs.yakut
    pkgs.python312Packages.email-validator
    pkgs.python312Packages.requests
    pkgs.python312Packages.python-dotenv
    pkgs.python312Packages.pyjwt
    pkgs.python312Packages.bcrypt
    pkgs.python312Packages.pydantic
    pkgs.python312Packages.uvicorn
    pkgs.python312Packages.starlette
    pkgs.python312Packages.fastapi
    pkgs.python312Packages.asyncpg
    pkgs.mongodb
  ];
}
