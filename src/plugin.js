/*
Data entry plugin for Gramps Web: a view at /plugin/data-entry/family to
enter a family in one go, with its parents (new or already in the tree), the
marriage and the children. Saving adds everything in one request.
*/

import {LitElement, css, html} from 'lit'
import {
  mdiClose,
  mdiContentSave,
  mdiPlus,
  mdiAccountMultiplePlus,
} from '@mdi/js'
// eslint-disable-next-line import/no-unresolved
import translations from 'virtual:translations'
import {GrampsjsPluginMixin, fireEvent} from '@gramps-web/plugin-sdk'
import {DataEntryParent, emptyParent} from './parent-field.js'
import {buildFamily, FEMALE, MALE, UNKNOWN} from './objects.js'
import {parseDate} from './dates.js'
import {fieldStyles} from './styles.js'

const FAMILY_TYPES = ['Married', 'Unmarried', 'Civil Union', 'Unknown']
const GENDERS = [
  [UNKNOWN, 'Unknown'],
  [MALE, 'Male'],
  [FEMALE, 'Female'],
]

const emptyChild = () => ({given: '', surname: '', gender: UNKNOWN, birth: ''})

// A new parent with its typed dates read, or an existing one
function readParent(value) {
  if (value?.handle) {
    return {value: {handle: value.handle}, valid: true}
  }
  const birth = parseDate(value?.birth)
  const death = parseDate(value?.death)
  return {
    value: {...value, birth: birth.date, death: death.date},
    valid: birth.valid && death.valid,
  }
}

// A random UUID, as the app makes handles. crypto.randomUUID() is missing
// on plain HTTP, which installations in a home network often use.
function makeHandle() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(
    12,
    16
  )}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

class DataEntryFamily extends GrampsjsPluginMixin(LitElement) {
  static get properties() {
    return {
      active: {type: Boolean},
      _father: {state: true},
      _mother: {state: true},
      _type: {state: true},
      _marriage: {state: true},
      _children: {state: true},
      _saving: {state: true},
      _error: {state: true},
    }
  }

  static get styles() {
    return [
      fieldStyles,
      css`
        :host {
          display: block;
          padding: 24px;
          color: var(--md-sys-color-on-background);
        }

        .form {
          display: flex;
          flex-direction: column;
          gap: 40px;
          max-width: 48em;
        }

        section {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        h3 {
          margin: 0;
          font-size: 1.1em;
          font-weight: 500;
        }

        .child {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(9em, 1fr)) 48px;
          gap: 16px;
          align-items: start;
        }

        /* level with the fields, below their labels */
        .child md-icon-button {
          margin-top: 26px;
        }

        .actions {
          display: flex;
          align-items: center;
          gap: 16px;
        }

        .error {
          color: var(--md-sys-color-error);
        }
      `,
    ]
  }

  static get translations() {
    return translations
  }

  constructor() {
    super()
    this.active = false
    this._reset()
    this._saving = false
    this._error = ''
  }

  _reset() {
    this._father = emptyParent()
    this._mother = emptyParent()
    this._type = 'Married'
    this._marriage = ''
    this._children = [emptyChild()]
  }

  render() {
    if (!this.appState.permissions?.canAdd) {
      return html`<p>${this._('You cannot add people to this tree.')}</p>`
    }
    return html`
      <div class="form">
        <data-entry-parent
          .appState=${this.appState}
          .label=${this._('Father')}
          .value=${this._father}
          @value-changed=${e => {
            this._father = e.detail.value
          }}
        ></data-entry-parent>
        <data-entry-parent
          .appState=${this.appState}
          .label=${this._('Mother')}
          .value=${this._mother}
          @value-changed=${e => {
            this._mother = e.detail.value
          }}
        ></data-entry-parent>
        ${this._renderFamily()} ${this._renderChildren()}
        <div class="actions">
          <md-filled-button
            type="button"
            ?disabled=${this._saving}
            @click=${this._save}
          >
            <grampsjs-icon
              slot="icon"
              path=${mdiContentSave}
              color="var(--md-sys-color-on-primary)"
            ></grampsjs-icon>
            ${this._('_Save')}
          </md-filled-button>
          ${this._saving
            ? html`<md-circular-progress indeterminate></md-circular-progress>`
            : ''}
          ${this._error ? html`<span class="error">${this._error}</span>` : ''}
        </div>
      </div>
    `
  }

  _renderFamily() {
    const {valid} = parseDate(this._marriage)
    return html`
      <section>
        <h3>${this._('Family')}</h3>
        <div class="fields">
          <label>
            ${this._('Relationship')}
            <select
              @change=${e => {
                this._type = e.target.value
              }}
            >
              ${FAMILY_TYPES.map(
                type => html`
                  <option value=${type} ?selected=${type === this._type}>
                    ${this._(type)}
                  </option>
                `
              )}
            </select>
          </label>
          <label>
            ${this._('Marriage Date')}
            <input
              .value=${this._marriage}
              placeholder="1850-03-12"
              aria-invalid=${valid ? 'false' : 'true'}
              @input=${e => {
                this._marriage = e.target.value
              }}
            />
            ${valid
              ? ''
              : html`<span class="invalid">${this._('Invalid date')}</span>`}
          </label>
        </div>
      </section>
    `
  }

  _renderChildren() {
    const surname = this._father.surname || ''
    return html`
      <section>
        <h3>${this._('Children')}</h3>
        ${this._children.map((child, i) =>
          this._renderChild(child, i, surname)
        )}
        <div>
          <md-text-button type="button" @click=${this._addChild}>
            <grampsjs-icon
              slot="icon"
              path=${mdiPlus}
              color="var(--md-sys-color-primary)"
            ></grampsjs-icon>
            ${this._('Add a child')}
          </md-text-button>
        </div>
      </section>
    `
  }

  _renderChild(child, index, surname) {
    const {valid} = parseDate(child.birth)
    return html`
      <div class="child">
        <label>
          ${this._('Given name')}
          <input
            .value=${child.given}
            @input=${e => this._setChild(index, 'given', e.target.value)}
          />
        </label>
        <label>
          ${this._('Surname')}
          <input
            .value=${child.surname}
            placeholder=${surname}
            @input=${e => this._setChild(index, 'surname', e.target.value)}
          />
        </label>
        <label>
          ${this._('Gender')}
          <select
            @change=${e =>
              this._setChild(index, 'gender', Number(e.target.value))}
          >
            ${GENDERS.map(
              ([value, label]) => html`
                <option value=${value} ?selected=${value === child.gender}>
                  ${this._(label)}
                </option>
              `
            )}
          </select>
        </label>
        <label>
          ${this._('Birth Date')}
          <input
            .value=${child.birth}
            placeholder="1850-03-12"
            aria-invalid=${valid ? 'false' : 'true'}
            @input=${e => this._setChild(index, 'birth', e.target.value)}
          />
          ${valid
            ? ''
            : html`<span class="invalid">${this._('Invalid date')}</span>`}
        </label>
        <md-icon-button
          type="button"
          aria-label=${this._('Remove')}
          @click=${() => this._removeChild(index)}
        >
          <grampsjs-icon
            path=${mdiClose}
            color="var(--md-sys-color-on-surface-variant)"
          ></grampsjs-icon>
        </md-icon-button>
      </div>
    `
  }

  _setChild(index, field, value) {
    this._children = this._children.map((child, i) =>
      i === index ? {...child, [field]: value} : child
    )
  }

  _addChild() {
    this._children = [...this._children, emptyChild()]
  }

  _removeChild(index) {
    this._children = this._children.filter((_, i) => i !== index)
  }

  // The form as buildFamily() takes it, or null if a date is invalid
  _readForm() {
    const father = readParent(this._father)
    const mother = readParent(this._mother)
    const marriage = parseDate(this._marriage)
    // children take the father's surname unless they have their own
    const familySurname = this._father.surname || ''
    const children = this._children.map(child => {
      const birth = parseDate(child.birth)
      return {
        value: {
          ...child,
          surname: child.surname || (child.given ? familySurname : ''),
          birth: birth.date,
        },
        valid: birth.valid,
      }
    })
    const valid =
      father.valid &&
      mother.valid &&
      marriage.valid &&
      children.every(child => child.valid)
    if (!valid) {
      return null
    }
    return {
      father: father.value,
      mother: mother.value,
      type: this._type,
      marriage: marriage.date,
      children: children.map(child => child.value),
    }
  }

  async _save() {
    if (this._saving) {
      return
    }
    const form = this._readForm()
    if (!form) {
      this._error = this._('Invalid date')
      return
    }
    let objects
    try {
      ;({objects} = buildFamily(form, makeHandle))
    } catch {
      this._error = this._('Enter at least one parent or child.')
      return
    }
    this._error = ''
    this._saving = true
    const data = await this.appState.apiPost('/api/objects/', objects)
    this._saving = false
    if ('error' in data) {
      this._error = data.error
      return
    }
    const family = data.data.find(item => item.new?._class === 'Family')?.new
    this._reset()
    if (family?.gramps_id) {
      fireEvent(this, 'nav', {path: `family/${family.gramps_id}`})
    }
  }
}

export async function register(host) {
  window.customElements.define('data-entry-parent', DataEntryParent)
  window.customElements.define('data-entry-family', DataEntryFamily)
  await host.ready()
  host.registerTranslations(translations)
  host.registerView({
    name: 'family',
    tag: 'data-entry-family',
    title: 'Data entry',
    icon: mdiAccountMultiplePlus,
  })
}
