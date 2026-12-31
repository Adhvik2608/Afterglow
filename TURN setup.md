# Afterglow V5.1 · TURN activation

Release 19 includes a relay client and a credential service for convoys and circuit races. At publication, the public site has no TURN provider configured. Direct WebRTC and the HTTPS motion relay work without any provider account. The test coturn server ran on loopback and was stopped after testing.

## Activate Cloudflare Realtime TURN

1. In your Cloudflare account, open Realtime TURN and create a key for Afterglow. Check your account's usage limits and charges before enabling it. See [Cloudflare's credential instructions](https://developers.cloudflare.com/realtime/turn/generate-credentials/).
2. Save the key ID as `TURN_KEY_ID` and its associated TURN key secret as `TURN_KEY_API_TOKEN` in the Afterglow site's server-side environment. Use the secret flag for both values. The latter is the secret from the TURN key, not an account-wide API token. Keep credentials out of chat, client code, invitation links and the source ZIP.
3. Redeploy the same Worker on the same site to apply the new environment. No source changes or database migration are required. Start a fresh convoy and open its private invitation from a second network.
4. Check F2 after both people start driving. **Direct** is a healthy result when the shorter path works. **TURN** indicates that Chrome selected a relay candidate. **Relay** indicates HTTPS. The server round trip and peer path measurements describe different connections.

## Use an existing coturn host instead

Configure coturn with a public address, a realm, REST authentication using a shared secret, and working relay ports. Set the site's `TURN_SHARED_SECRET` to the matching random secret of at least 24 characters and `TURN_URLS` to the corresponding comma-separated endpoints. For example, replace the placeholder host in `turn:relay.example:3478?transport=udp,turn:relay.example:3478?transport=tcp,turns:relay.example:443?transport=tcp`. Use a valid certificate for TLS. For a public server, block local and private peer destinations and set quotas. See [coturn configuration](https://github.com/coturn/coturn/blob/master/examples/etc/turnserver.conf). Cloudflare takes priority if both providers are present.

## Validate with a real relay

The local preview reads the same environment variable names. Use a secure environment, then run `npm ci`, `npm run build` and `npm run preview` from the source directory. To test a coturn server with Chrome installed, run `node convoy-check.mjs --mixed --turn` with the coturn variables set. Test each transport separately by specifying a single URL. Run `node turn-circuit-check.mjs` for a circuit using either configuration. The browser tests use relay-only ICE and require an actual selected relay candidate. A regular public game uses automatic path selection.

## Operational limits

The server checks the seat token, room lifetime and presence of another active seat before issuing temporary credentials. Credentials expire within 62 minutes. A seat can request credentials once per 30 seconds, with a site-wide cap of 120 grants in that window. A client shares one request between nearby connections. These checks limit accidental use. Anyone able to create and join rooms can still consume relay bandwidth. Set provider quotas and monitor usage. To disable new grants, remove the provider variables and redeploy. Existing credentials may remain usable until expiry.
