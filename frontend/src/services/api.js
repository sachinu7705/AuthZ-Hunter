import axios from "axios";
import desktopData from "./desktopData";
import { isDesktopOffline } from "./appMode";

const api = axios.create({
  baseURL: "http://127.0.0.1:5000/api",
  timeout: 10000,
});

export default isDesktopOffline ? desktopData : api;
