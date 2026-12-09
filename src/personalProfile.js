// Only editable personal fields belong in this request. School/class, IDs,
// academic results and security fields must never be copied into the form DTO.
export function personalProfileValues(user){
 const p=user?.studentProfile||{};
 return {name:user?.name??'',email:user?.email??'',phone:user?.phone??'',
  icNumber:p.icNumber??'',dateOfBirth:p.dateOfBirth?.slice(0,10)||'',
  gender:p.gender??'',nationality:p.nationality??'',race:p.race??'',bio:p.bio??''};
}
