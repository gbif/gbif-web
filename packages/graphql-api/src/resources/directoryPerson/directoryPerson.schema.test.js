/* eslint-env mocha */
import assert from 'assert';
import { buildSchema, print, validate, parse, GraphQLEnumType } from 'graphql';
import typeDef from './directoryPerson.type';
import { VOLUNTEER_ROLES, VALID_GBIF_ROLES } from './validGbifRoles';

// the type definitions reference types of other resources
const schema = buildSchema(`
  type Query { _: Boolean }
  type Participant { id: ID }
  ${print(typeDef)}
`);

describe('directoryVolunteers schema', () => {
  it('only allows the volunteer roles, as an enum in the schema', () => {
    const roleType = schema.getType('DirectoryVolunteerRoleType');
    assert.ok(roleType instanceof GraphQLEnumType);
    assert.deepStrictEqual(
      roleType.getValues().map((v) => v.name),
      VOLUNTEER_ROLES,
    );
    for (const role of VOLUNTEER_ROLES) assert.ok(VALID_GBIF_ROLES.has(role), role);
  });

  const check = (role) =>
    validate(schema, parse(`{ directoryVolunteers(role: ${role}) { count } }`)).map((e) => e.message);

  it('accepts a volunteer role', () => {
    assert.deepStrictEqual(check('TRANSLATOR'), []);
  });

  it('rejects every other role at validation, before any resolver runs', () => {
    for (const role of [
      'INVOICE_CONTACT',
      'FUNDING_CONTACT',
      'HEAD_OF_DELEGATION',
      'AWARD_WINNER',
      '"TRANSLATOR"',
      'translator',
    ]) {
      assert.strictEqual(check(role).length, 1, role);
    }
  });
});
