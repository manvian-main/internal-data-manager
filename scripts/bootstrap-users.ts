import { bootstrapUsers } from "../src/modules/users/bootstrap";

bootstrapUsers()
  .then((result) => {
    console.log(JSON.stringify(result, null, 2));
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "User bootstrap failed";
    console.error(message);
    process.exitCode = 1;
  });
