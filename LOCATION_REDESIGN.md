# Location redesign — staged UI

LocationAuthorizationPanel is a presentational component with typed data
and action callbacks. It is not yet mounted in the live Team/HR workspace.
No mocked authorization is used in production.

Integration pending: scoped backend CRUD, edit dialogs, confirmation before
revocation, history API, employee location picker, shift template and
schedule selectors, attendance location selection, API integration tests.
Use backend effective_status, never browser time as an authorization check.
