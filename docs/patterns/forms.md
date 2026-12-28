# Storefront forms

Contact and email-consent forms work without JavaScript, then gain client
validation. Shopify CAPTCHA owns the final submission (see Known Issues).

## Progressively enhanced Shopify form

Render the native `{% form %}`, wrap it in `<tr-shopify-form>`. The element
turns off native validation, shows accessible Zod errors, and its
capture-phase submit listener stops only invalid submits — valid ones go on to
Shopify's CAPTCHA flow untouched. While that runs, the form is
`aria-busy="true"`, announces a polite status and blocks double submits. On
return, Liquid sets only `data-form-server-status` on an empty message region;
the element injects the localized text into that existing live region.

**Canonical:** [`src/blocks/contact/form/block.liquid`](../../src/blocks/contact/form/block.liquid)
→ [`src/core/custom-elements/shopify-form/index.ts`](../../src/core/custom-elements/shopify-form/index.ts)

```liquid
<tr-shopify-form data-invalid-email="{{ block.settings.invalid_email_message | escape_once }}" …>
  {% form 'contact', id: form_id, return_to: 'back', data-shopify-captcha: 'true' %}
    <div role="alert" aria-atomic="true" data-form-message="error"
      {% if form.errors %}data-form-server-status="error"{% endif %}></div>
    <div role="status" aria-live="polite" data-form-message="success"
      {% if form.posted_successfully? %}data-form-server-status="success"{% endif %}></div>
    <p role="status" aria-live="polite" data-form-pending></p>
  {% endform %}
</tr-shopify-form>
```

- Never `fetch` from the `Shopify.captcha.protect` callback: Shopify's own
  submit listener gets the token and submits natively.
- Required controls (submit button, marketing consent) belong to the parent
  form block; child blocks are only fields and presentation.
- Validate before entering the submitting state, and reset it in `finally`.

## Provider-switched form wrapper (token capture)

When one block renders the same fields inside `{% form %}` or a plain
`<form>`, capture the fields once with placeholder tokens and replace them per
branch — `form.*` only resolves inside `{% form %}`.

**Canonical:** [`src/blocks/email/signup/block.liquid`](../../src/blocks/email/signup/block.liquid)

```liquid
{%- capture fields -%}
  <input name="contact[email]" value="__TR_EMAIL_VALUE__" …>
  <div data-form-message="error" __TR_ERROR_STATUS__></div>
{%- endcapture -%}

{% form 'customer', id: form_id %}
  {% liquid
    assign email_value = form.email | default: customer.email | escape
    assign error_status = ''
    if form.errors
      assign error_status = 'data-form-server-status="error"'
    endif
  %}
  {{ fields | replace: '__TR_EMAIL_VALUE__', email_value | replace: '__TR_ERROR_STATUS__', error_status }}
{% endform %}
```

The Klaviyo branch posts to Klaviyo's client API: treat `response.ok` as
success and never parse the empty `202` body.
