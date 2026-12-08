import { Instagram } from '../core/constants.js';

export const AccountRepository = {
  create(username,name) {
    username = Instagram.username(username);
    return {username,name:String(name || username).trim(),marks:Object.create(null),snapshots:[]};
  }
};
