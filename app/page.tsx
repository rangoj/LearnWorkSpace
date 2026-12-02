import Studio from './studio';
import AccountForm from './account-form';
import {accountSession,accountTables,bindingOwner,registrationOpen} from '../lib/accounts';
export const dynamic='force-dynamic';
export default async function Home(){
  await accountTables();
  if(await accountSession())return <Studio/>;
  return <AccountForm bind={!!await bindingOwner()} open={await registrationOpen()}/>;
}
