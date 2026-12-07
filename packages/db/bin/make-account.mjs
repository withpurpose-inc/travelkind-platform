// Makes a database account that owns nothing, unless there is one by that name
// already, and gives it the rows of every table now in the schemas. An account
// that is there keeps its password. The client signs in as the tables' owner.
/**
 * @param {import("pg").ClientBase} client
 * @param {{ name: string, password: string, schemas: ReadonlyArray<string> }} account
 */
export async function makeAccount(client, { name, password, schemas }) {
  const account = client.escapeIdentifier(name);
  const found = await client.query("SELECT FROM pg_roles WHERE rolname = $1", [name]);
  if (found.rowCount === 0) {
    // This statement takes no parameters.
    await client.query(`CREATE ROLE ${account} LOGIN PASSWORD ${client.escapeLiteral(password)}`);
  }
  for (const schema of schemas) {
    await client.query(`GRANT USAGE ON SCHEMA ${schema} TO ${account}`);
    await client.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${schema} TO ${account}`,
    );
    await client.query(`GRANT USAGE ON ALL SEQUENCES IN SCHEMA ${schema} TO ${account}`);
  }
}
