import {createContext,useContext,useId,useState} from 'react';
const DisclosureContext=createContext(null);
export function useProgrammeDisclosure(){return useContext(DisclosureContext);}
export default function ProgrammeDisclosureGroup({children,className=''}) {
 const [openId,setOpenId]=useState(null),id=useId();
 return <DisclosureContext.Provider value={{openId,setOpenId,id}}><div className={className} data-programme-group>{children}</div></DisclosureContext.Provider>;
}
