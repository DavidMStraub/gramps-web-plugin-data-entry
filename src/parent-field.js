/*
A parent of the new family: a new person, or someone already in the tree,
found by searching. `value` is {given, surname, birth, death} with the
dates as typed, or {handle, name, surname} for an existing person.
*/

import {LitElement, css, html} from 'lit'
import {mdiAccountPlus, mdiAccountSearch, mdiClose} from '@mdi/js'
// eslint-disable-next-line import/no-unresolved
import translations from 'virtual:translations'
import {GrampsjsPluginMixin, fireEvent} from '@gramps-web/plugin-sdk'
import {parseDate} from './dates.js'
import {fieldStyles} from './styles.js'

const SEARCH_DELAY = 300

export const emptyParent = () => ({
  given: '',
  surname: '',
  birth: '',
  death: '',
})

export class DataEntryParent extends GrampsjsPluginMixin(LitElement) {
  static get properties() {
    return {
      label: {type: String},
      value: {type: Object},
      _searching: {state: true},
      _results: {state: true},
    }
  }

  static get styles() {
    return [
      fieldStyles,
      css`
        :host {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
        }

        h3 {
          margin: 0;
          font-size: 1.1em;
          font-weight: 500;
        }

        .selected {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          min-height: 44px;
          padding: 0 4px 0 12px;
          border-radius: 8px;
          background-color: var(--md-sys-color-secondary-container);
          color: var(--md-sys-color-on-secondary-container);
        }

        md-list {
          --md-list-container-color: transparent;
          padding: 0;
        }

        .dates {
          color: var(--md-sys-color-on-surface-variant);
        }
      `,
    ]
  }

  static get translations() {
    return translations
  }

  constructor() {
    super()
    this.label = ''
    this.value = emptyParent()
    this._searching = false
    this._results = []
    this._query = ''
    this._timer = null
  }

  get _isExisting() {
    return this._searching || !!this.value?.handle
  }

  render() {
    return html`
      <div class="header">
        <h3>${this.label}</h3>
        ${this._isExisting
          ? this._renderModeButton(
              'Add a new person',
              mdiAccountPlus,
              this._useNew
            )
          : this._renderModeButton(
              'Select an existing person',
              mdiAccountSearch,
              this._useExisting
            )}
      </div>
      ${this._isExisting ? this._renderExisting() : this._renderNew()}
    `
  }

  _renderModeButton(label, icon, handler) {
    return html`
      <md-text-button @click=${handler}>
        <grampsjs-icon
          slot="icon"
          path=${icon}
          color="var(--md-sys-color-primary)"
        ></grampsjs-icon>
        ${this._(label)}
      </md-text-button>
    `
  }

  _renderNew() {
    const {given, surname, birth, death} = this.value
    return html`
      <div class="fields">
        ${this._renderInput('given', 'Given name', given)}
        ${this._renderInput('surname', 'Surname', surname)}
        ${this._renderDate('birth', 'Birth Date', birth)}
        ${this._renderDate('death', 'Death Date', death)}
      </div>
    `
  }

  _renderInput(field, label, value) {
    return html`
      <label>
        ${this._(label)}
        <input
          .value=${value ?? ''}
          @input=${e => this._set(field, e.target.value)}
        />
      </label>
    `
  }

  _renderDate(field, label, value) {
    const {valid} = parseDate(value)
    return html`
      <label>
        ${this._(label)}
        <input
          .value=${value ?? ''}
          placeholder="1850-03-12"
          aria-invalid=${valid ? 'false' : 'true'}
          @input=${e => this._set(field, e.target.value)}
        />
        ${valid
          ? ''
          : html`<span class="invalid">${this._('Invalid date')}</span>`}
      </label>
    `
  }

  _renderExisting() {
    if (this.value?.handle) {
      return html`
        <div class="selected">
          <span>${this.value.name}</span>
          <md-icon-button aria-label=${this._('Clear')} @click=${this._clear}>
            <grampsjs-icon
              path=${mdiClose}
              color="var(--md-sys-color-on-secondary-container)"
            ></grampsjs-icon>
          </md-icon-button>
        </div>
      `
    }
    return html`
      <label>
        ${this._('Search')}
        <input type="search" @input=${this._handleQuery} />
      </label>
      ${this._results.length > 0
        ? html`
            <md-list>
              ${this._results.map(
                person => html`
                  <md-list-item
                    type="button"
                    @click=${() => this._select(person)}
                  >
                    ${person.name}
                    <span slot="supporting-text" class="dates"
                      >${person.dates}</span
                    >
                  </md-list-item>
                `
              )}
            </md-list>
          `
        : ''}
    `
  }

  _set(field, fieldValue) {
    this._change({...this.value, [field]: fieldValue})
  }

  _change(value) {
    this.value = value
    fireEvent(this, 'value-changed', {value})
  }

  _useNew() {
    this._searching = false
    this._results = []
    this._change(emptyParent())
  }

  _useExisting() {
    this._searching = true
    this._results = []
    this._change(emptyParent())
  }

  _clear() {
    this._searching = true
    this._results = []
    this._change(emptyParent())
  }

  _select(person) {
    this._searching = false
    this._results = []
    this._change({
      handle: person.handle,
      name: person.name,
      surname: person.surname,
    })
  }

  _handleQuery(e) {
    this._query = e.target.value.trim()
    clearTimeout(this._timer)
    this._timer = setTimeout(() => this._search(), SEARCH_DELAY)
  }

  async _search() {
    const query = this._query
    if (!query) {
      this._results = []
      return
    }
    const lang = this.appState.i18n?.lang || 'en'
    const data = await this.appState.apiGet(
      `/api/search/?query=${encodeURIComponent(
        query
      )}&locale=${lang}&profile=self&type=person&page=1&pagesize=8`
    )
    // a newer query has been typed in the meantime
    if (query !== this._query || !('data' in data)) {
      return
    }
    this._results = data.data.map(({object}) => {
      const {profile = {}} = object
      return {
        handle: object.handle,
        name: profile.name_display || object.gramps_id,
        surname: profile.name_surname ?? '',
        dates: [profile.birth?.date, profile.death?.date]
          .filter(Boolean)
          .join(' – '),
      }
    })
  }
}
