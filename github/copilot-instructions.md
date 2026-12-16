# Project rules
- Node 22, TypeScript strict. No `any`, no `!` assertions.
- Microservices: services never import each other's code or touch each other's database.
- Services talk only via gRPC (contracts in /proto). REST exists only in the gateway.
- Every tenant table has `operator_id`; every repository method requires `operatorId`.
- Layers: handler -> service -> repository. Services never import `pg` or gRPC.
- Functions <= 30 lines, files <= 200 lines. No ORM, no DI framework.
- Never use `console.log` or read `process.env` outside `config/env.ts`.
- Full details are in SPEC.md. Follow it literally.