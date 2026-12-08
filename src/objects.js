/*
Turns the form into the Gramps objects that POST /api/objects/ adds in one
transaction: the new people with their events first, then the family. The
server links the family's parents and children back to it.

A parent is {handle} for someone already in the tree, or
{given, surname, birth, death} for a new person, with Gramps dates or null.
A child is {given, surname, gender, birth}.
*/

// Gramps' genders
export const FEMALE = 0
export const MALE = 1
export const UNKNOWN = 2

const isBlank = value => !`${value ?? ''}`.trim()

// Whether a new person has anything to create them from
export function hasData(person) {
  return (
    !isBlank(person?.given) ||
    !isBlank(person?.surname) ||
    !!person?.birth ||
    !!person?.death
  )
}

function event(makeHandle, type, date) {
  return {_class: 'Event', handle: makeHandle(), type, date}
}

// [person, ...events]
function newPerson(makeHandle, {given, surname, gender, birth, death}) {
  const events = []
  if (birth) {
    events.push(event(makeHandle, 'Birth', birth))
  }
  if (death) {
    events.push(event(makeHandle, 'Death', death))
  }
  const person = {
    _class: 'Person',
    handle: makeHandle(),
    gender,
    primary_name: {
      _class: 'Name',
      first_name: `${given ?? ''}`.trim(),
      surname_list: [
        {_class: 'Surname', surname: `${surname ?? ''}`.trim(), primary: true},
      ],
    },
    event_ref_list: events.map(e => ({
      _class: 'EventRef',
      ref: e.handle,
      role: 'Primary',
    })),
    birth_ref_index: birth ? 0 : -1,
    death_ref_index: death ? events.length - 1 : -1,
  }
  return [person, ...events]
}

// The handle of a parent, and the objects to create for them
function parent(makeHandle, value, gender) {
  if (value?.handle) {
    return {handle: value.handle, objects: []}
  }
  if (!hasData(value)) {
    return {handle: null, objects: []}
  }
  const objects = newPerson(makeHandle, {...value, gender})
  return {handle: objects[0].handle, objects}
}

// {objects, familyHandle}; throws if the family would be empty
export function buildFamily(
  {father, mother, type = 'Married', marriage = null, children = []},
  makeHandle
) {
  const dad = parent(makeHandle, father, MALE)
  const mum = parent(makeHandle, mother, FEMALE)
  const kids = children
    .filter(hasData)
    .map(child =>
      newPerson(makeHandle, {...child, gender: child.gender ?? UNKNOWN})
    )
  if (!dad.handle && !mum.handle && kids.length === 0) {
    throw new Error('empty family')
  }
  const marriageEvent = marriage
    ? event(makeHandle, 'Marriage', marriage)
    : null
  const family = {
    _class: 'Family',
    handle: makeHandle(),
    type,
    ...(dad.handle ? {father_handle: dad.handle} : {}),
    ...(mum.handle ? {mother_handle: mum.handle} : {}),
    child_ref_list: kids.map(([child]) => ({
      _class: 'ChildRef',
      ref: child.handle,
    })),
    event_ref_list: marriageEvent
      ? [{_class: 'EventRef', ref: marriageEvent.handle, role: 'Family'}]
      : [],
  }
  return {
    objects: [
      ...dad.objects,
      ...mum.objects,
      ...kids.flat(),
      ...(marriageEvent ? [marriageEvent] : []),
      family,
    ],
    familyHandle: family.handle,
  }
}
