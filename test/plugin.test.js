import {describe, it, expect} from 'vitest'
import {parseDate} from '../src/dates.js'
import {buildFamily, FEMALE, MALE, UNKNOWN} from '../src/objects.js'

const dateval = text => parseDate(text).date?.dateval
const modifier = text => parseDate(text).date?.modifier

describe('reading dates', () => {
  it.each([
    ['1850', [0, 0, 1850, false]],
    ['1850-03', [0, 3, 1850, false]],
    ['1850-03-12', [12, 3, 1850, false]],
    ['12.3.1850', [12, 3, 1850, false]],
    [' 29.2.1852 ', [29, 2, 1852, false]],
  ])('reads %s', (text, expected) => {
    expect(dateval(text)).toEqual(expected)
  })

  it.each([
    ['abt 1850', 3],
    ['ca. 1850', 3],
    ['~1850', 3],
    ['bef 1850', 1],
    ['<1850', 1],
    ['aft 1850-03', 2],
    ['1850', 0],
  ])('reads the modifier of %s', (text, expected) => {
    expect(modifier(text)).toBe(expected)
  })

  it('leaves an empty field empty', () => {
    expect(parseDate('  ')).toEqual({date: null, valid: true})
    expect(parseDate(undefined)).toEqual({date: null, valid: true})
  })

  it.each(['1850-13', '31.4.1850', '29.2.1851', 'March 1850', '0', '1850/03'])(
    'refuses %s',
    text => {
      expect(parseDate(text)).toEqual({date: null, valid: false})
    }
  )

  it('leaves the sort value to the server', () => {
    expect(parseDate('1850').date.sortval).toBe(0)
  })
})

describe('building a family', () => {
  const handles = () => {
    let i = 0
    return () => `h${(i += 1)}`
  }
  const date = text => parseDate(text).date

  it('creates new parents and children before the family', () => {
    const {objects, familyHandle} = buildFamily(
      {
        father: {given: 'Johann', surname: 'Meier', birth: date('1820')},
        mother: {given: 'Anna', surname: 'Huber', death: date('1890')},
        marriage: date('1845-05-01'),
        children: [
          {
            given: 'Maria',
            surname: 'Meier',
            gender: FEMALE,
            birth: date('1846'),
          },
          {given: '', surname: '', gender: UNKNOWN, birth: null},
        ],
      },
      handles()
    )
    expect(objects.map(o => `${o._class}:${o.type ?? ''}`)).toEqual([
      'Person:',
      'Event:Birth',
      'Person:',
      'Event:Death',
      'Person:',
      'Event:Birth',
      'Event:Marriage',
      'Family:Married',
    ])
    const [father, , mother, , child, , marriage, family] = objects
    expect(father.gender).toBe(MALE)
    expect(father.birth_ref_index).toBe(0)
    expect(father.death_ref_index).toBe(-1)
    expect(mother.gender).toBe(FEMALE)
    expect(mother.birth_ref_index).toBe(-1)
    expect(mother.death_ref_index).toBe(0)
    expect(child.primary_name.first_name).toBe('Maria')
    expect(child.primary_name.surname_list[0].surname).toBe('Meier')
    expect(family.handle).toBe(familyHandle)
    expect(family.father_handle).toBe(father.handle)
    expect(family.mother_handle).toBe(mother.handle)
    // the empty child row is left out
    expect(family.child_ref_list).toEqual([
      {_class: 'ChildRef', ref: child.handle},
    ])
    expect(family.event_ref_list).toEqual([
      {_class: 'EventRef', ref: marriage.handle, role: 'Family'},
    ])
  })

  it('links parents already in the tree without creating them', () => {
    const {objects} = buildFamily(
      {
        father: {handle: 'existing-father'},
        mother: {given: '', surname: '', birth: null, death: null},
        children: [{given: 'Karl', surname: 'Meier', birth: null}],
      },
      handles()
    )
    const family = objects.at(-1)
    expect(family.father_handle).toBe('existing-father')
    expect(family).not.toHaveProperty('mother_handle')
    expect(objects.filter(o => o._class === 'Person')).toHaveLength(1)
    expect(objects.filter(o => o._class === 'Person')[0].gender).toBe(UNKNOWN)
  })

  it('keeps a person with both dates in order', () => {
    const {objects} = buildFamily(
      {father: {given: 'A', birth: date('1800'), death: date('1870')}},
      handles()
    )
    const [father, birth, death] = objects
    expect(father.event_ref_list.map(r => r.ref)).toEqual([
      birth.handle,
      death.handle,
    ])
    expect(father.birth_ref_index).toBe(0)
    expect(father.death_ref_index).toBe(1)
  })

  it('refuses an empty family', () => {
    expect(() =>
      buildFamily({father: {}, mother: {}, children: [{given: ' '}]}, handles())
    ).toThrow('empty family')
  })
})
