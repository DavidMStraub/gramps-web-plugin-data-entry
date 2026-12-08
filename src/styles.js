import {css} from 'lit'

// Form fields in the app's colours, since plugins cannot rely on the app's
// text field elements
export const fieldStyles = css`
  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.9em;
    color: var(--md-sys-color-on-surface-variant);
  }

  input,
  select {
    box-sizing: border-box;
    width: 100%;
    height: 48px;
    padding: 10px 12px;
    border: 1px solid var(--md-sys-color-outline);
    border-radius: 8px;
    background-color: var(--md-sys-color-surface);
    color: var(--md-sys-color-on-surface);
    font: inherit;
    font-size: 1rem;
  }

  input:focus,
  select:focus {
    outline: 2px solid var(--md-sys-color-primary);
    outline-offset: -1px;
  }

  input[aria-invalid='true'] {
    border-color: var(--md-sys-color-error);
  }

  .invalid {
    color: var(--md-sys-color-error);
  }

  .fields {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(10em, 1fr));
    gap: 16px;
  }
`
